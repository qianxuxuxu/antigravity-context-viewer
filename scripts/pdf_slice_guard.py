#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""PDF overflow guard: pure-stdlib probing, lossless page slicing, and PreToolUse hook."""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import importlib.util
import io
import json
import math
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
import time
import warnings
import zlib

# Allow optional user-local packages directory under AntigravityContextMeter state dir
def _get_state_dir() -> str:
    env_dir = os.environ.get("AG_METER_STATE_DIR")
    if env_dir:
        return env_dir
    home = os.path.expanduser("~")
    if sys.platform == "win32":
        base = os.environ.get("LOCALAPPDATA") or os.path.join(home, "AppData", "Local")
    elif sys.platform == "darwin":
        base = os.path.join(home, "Library", "Application Support")
    else:
        base = os.environ.get("XDG_STATE_HOME") or os.path.join(home, ".local", "state")
    return os.path.join(base, "AntigravityContextMeter")


_PKG_DIR = os.path.join(_get_state_dir(), "python-packages")
if os.path.isdir(_PKG_DIR) and _PKG_DIR not in sys.path:
    sys.path.insert(0, _PKG_DIR)

# Local heuristic thresholds (configurable; NOT universal official model ceilings)
DEFAULT_THRESHOLDS = {
    "warnMb": 8.0,
    "highRiskMb": 16.0,
    "warnPages": 30,
    "highRiskPages": 80,
    "scannedWarnMb": 4.0,
    "scannedHighRiskMb": 8.0,
    "scannedWarnPages": 15,
    "scannedHighRiskPages": 25,
    "warnAccumulatedRefs": 3,
    "highRiskAccumulatedRefs": 5,
    "warnAccumulatedMb": 12.0,
    "highRiskAccumulatedMb": 20.0,
    "warnAccumulatedPages": 60,
    "highRiskAccumulatedPages": 120,
}

THRESHOLD_DISCLAIMER = (
    "以上风险分级仅基于本地启发式防溢出参考阈值（可自定义，非所有模型或服务商的统一官方上限）；"
    "不同模型、接口与网关对单次请求体积、页数及多轮累计载荷的限制存在差异。"
)

CONTENT_TYPE_LABELS = {
    "text": "文字型",
    "scanned": "扫描型",
    "mixed": "图文混排",
    "unknown": "未知",
}

SLICE_DIR_NAME = "ag-pdf-guard-slices"
SLICE_SUFFIX = ".agslice.pdf"
PATH_KEYS = ("Path", "path", "AbsolutePath", "file_path", "FilePath", "TargetFile", "target_file")
PDF_READ_TOOLS = frozenset({"read_file", "view_file"})
MAX_STDLIB_SCAN_BYTES = 32 * 1024 * 1024
MAX_STDLIB_STREAMS = 160
MAX_DECOMPRESSED_STREAM = 512 * 1024


def _env_float(name: str, default: float) -> float:
    raw = os.environ.get(name)
    if not raw:
        return default
    try:
        v = float(raw.strip())
        return v if math.isfinite(v) and v > 0 else default
    except ValueError:
        return default


def _env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if not raw:
        return default
    try:
        v = int(raw.strip())
        return v if v > 0 else default
    except ValueError:
        return default


def resolve_thresholds(overrides: dict | None = None) -> dict:
    t = dict(DEFAULT_THRESHOLDS)
    t["warnMb"] = _env_float("AG_PDF_GUARD_WARN_MB", t["warnMb"])
    t["highRiskMb"] = _env_float("AG_PDF_GUARD_HIGH_RISK_MB", t["highRiskMb"])
    t["warnPages"] = _env_int("AG_PDF_GUARD_WARN_PAGES", t["warnPages"])
    t["highRiskPages"] = _env_int("AG_PDF_GUARD_HIGH_RISK_PAGES", t["highRiskPages"])
    if overrides:
        for k, v in overrides.items():
            if k in t and v is not None:
                try:
                    num = float(v)
                    if math.isfinite(num) and num > 0:
                        t[k] = int(num) if isinstance(DEFAULT_THRESHOLDS[k], int) else num
                except (TypeError, ValueError):
                    pass
    if t["highRiskMb"] < t["warnMb"]:
        t["highRiskMb"] = t["warnMb"]
    if t["highRiskPages"] < t["warnPages"]:
        t["highRiskPages"] = t["warnPages"]
    return t


def default_slice_dir() -> Path:
    env_dir = os.environ.get("AG_PDF_GUARD_SLICE_DIR")
    if env_dir and env_dir.strip():
        return Path(env_dir.strip()).resolve()
    return Path(tempfile.gettempdir()) / SLICE_DIR_NAME


def is_sliced_pdf_path(pdf_path: Path) -> bool:
    name_low = pdf_path.name.lower()
    if name_low.endswith(SLICE_SUFFIX):
        return True
    try:
        parts_low = [p.lower() for p in pdf_path.resolve().parts]
        if SLICE_DIR_NAME in parts_low:
            return True
    except OSError:
        pass
    return False


def base64_encoded_size(raw_bytes: int) -> int:
    if raw_bytes <= 0:
        return 0
    return ((raw_bytes + 2) // 3) * 4


def round_mb(num_bytes: int) -> float:
    return round(num_bytes / (1024 * 1024), 3)


def format_size_human(num_bytes: int) -> str:
    if num_bytes < 1024:
        return f"{num_bytes} B"
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.1f} KB"
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def _sanitize_stem(name: str) -> str:
    stem = Path(name).stem
    cleaned = re.sub(r"[^A-Za-z0-9._\-\u4e00-\u9fff]+", "_", stem).strip("._-")
    if not cleaned:
        cleaned = "document"
    return cleaned[:48]


def format_pages_label(pages: list[int]) -> str:
    if not pages:
        return "empty"
    ranges: list[str] = []
    start = prev = pages[0]
    for p in pages[1:]:
        if p == prev + 1:
            prev = p
        else:
            ranges.append(f"{start}-{prev}" if start != prev else str(start))
            start = prev = p
    ranges.append(f"{start}-{prev}" if start != prev else str(start))
    label = ",".join(ranges)
    if len(label) > 32:
        label = f"{pages[0]}-{pages[-1]}_n{len(pages)}"
    return label.replace(",", "_")


def parse_page_spec(spec: str, total_pages: int | None = None) -> list[int]:
    if not isinstance(spec, str) or not spec.strip():
        raise ValueError("页码范围不能为空，请使用如 1-5 或 1,3,5-8 的格式")
    raw_tokens = [tok.strip() for tok in spec.split(",")]
    pages_set: set[int] = set()
    for tok in raw_tokens:
        if not tok:
            raise ValueError(f"页码范围包含空项: {spec!r}")
        if "-" in tok:
            parts = tok.split("-")
            if len(parts) != 2 or not parts[0].strip().isdigit() or not parts[1].strip().isdigit():
                raise ValueError(f"无效的页码区间 {tok!r}，请使用如 1-5 的正整数区间")
            start_p = int(parts[0].strip())
            end_p = int(parts[1].strip())
            if start_p < 1 or end_p < 1:
                raise ValueError(f"页码必须从 1 开始: {tok!r}")
            if start_p > end_p:
                raise ValueError(f"页码区间起止倒置 ({start_p} > {end_p}): {tok!r}")
            if end_p - start_p > 5000:
                raise ValueError(f"单次请求页码跨度过大: {tok!r}")
            for p in range(start_p, end_p + 1):
                pages_set.add(p)
        else:
            if not tok.isdigit():
                raise ValueError(f"无效页码 {tok!r}，页码必须为正整数")
            p = int(tok)
            if p < 1:
                raise ValueError(f"页码必须从 1 开始: {tok!r}")
            pages_set.add(p)
    pages = sorted(pages_set)
    if not pages:
        raise ValueError("未解析出任何有效页码")
    if total_pages is not None and total_pages > 0:
        out_of_range = [p for p in pages if p > total_pages]
        if out_of_range:
            raise ValueError(
                f"请求页码 {out_of_range[0]} 超出 PDF 总页数 {total_pages}（合法范围 1-{total_pages}）"
            )
    return pages


def compute_slice_output_path(pdf_path: Path, pages: list[int], out_dir: Path | None = None) -> Path:
    resolved = pdf_path.resolve()
    try:
        st = resolved.stat()
        sig_src = f"{resolved}|{st.st_size}|{st.st_mtime_ns}|{','.join(map(str, pages))}"
    except OSError:
        sig_src = f"{resolved}|{','.join(map(str, pages))}"
    short_hash = hashlib.sha256(sig_src.encode("utf-8", errors="replace")).hexdigest()[:8]
    label = format_pages_label(pages)
    stem = _sanitize_stem(resolved.name)
    target_dir = out_dir.resolve() if out_dir is not None else default_slice_dir()
    return target_dir / f"{stem}.pages_{label}.{short_hash}{SLICE_SUFFIX}"


def _detect_available_backends(disable_libs: bool = False) -> list[str]:
    if disable_libs or os.environ.get("AG_PDF_GUARD_DISABLE_LIBS") == "1":
        return []
    found: list[str] = []
    if importlib.util.find_spec("pypdf") is not None:
        found.append("pypdf")
    if importlib.util.find_spec("pymupdf") is not None or importlib.util.find_spec("fitz") is not None:
        found.append("pymupdf")
    if importlib.util.find_spec("PyPDF2") is not None:
        found.append("PyPDF2")
    return found


def _import_pymupdf():
    with contextlib.redirect_stdout(io.StringIO()), warnings.catch_warnings():
        warnings.simplefilter("ignore")
        if importlib.util.find_spec("pymupdf") is not None:
            import pymupdf
            return pymupdf
        import fitz
        return fitz


def _classify_content(
    page_count: int | None,
    sampled_pages: int,
    text_pages: int,
    image_pages: int,
    total_text_chars: int,
    total_images: int,
) -> str:
    if sampled_pages <= 0:
        if total_text_chars > 0 and total_images == 0:
            return "text"
        if total_images > 0 and total_text_chars < 20:
            return "scanned"
        if total_images > 0 and total_text_chars >= 20:
            return "mixed"
        return "unknown"

    if image_pages == 0 and total_images == 0:
        return "text" if (text_pages > 0 or total_text_chars > 0) else "unknown"

    avg_chars_per_sampled = total_text_chars / max(1, sampled_pages)
    text_ratio = text_pages / max(1, sampled_pages)
    if text_pages == 0 or (avg_chars_per_sampled < 20 and text_ratio < 0.25):
        return "scanned"
    return "mixed"


def _estimate_tokens(
    page_count: int | None,
    sampled_pages: int,
    total_text_chars: int,
    image_pages: int,
    content_type: str,
) -> dict:
    pages = page_count or sampled_pages or 1
    scale = (pages / sampled_pages) if (sampled_pages > 0 and pages > sampled_pages) else 1.0
    est_chars = int(round(total_text_chars * scale))
    text_low = math.ceil(est_chars / 4.0) if est_chars > 0 else 0
    text_high = math.ceil(est_chars * 1.2) if est_chars > 0 else 0

    est_image_pages = int(round(image_pages * scale)) if sampled_pages > 0 else (pages if content_type == "scanned" else 0)
    if content_type == "scanned":
        vis_low = pages * 900
        vis_high = pages * 2200
    elif content_type == "mixed":
        img_p = max(1, est_image_pages)
        vis_low = img_p * 500
        vis_high = img_p * 1600
    elif content_type == "unknown":
        vis_low = pages * 300
        vis_high = pages * 1500
    else:
        vis_low = 0
        vis_high = 0

    return {
        "low": max(1, text_low + vis_low),
        "high": max(1, text_high + vis_high),
        "estimatedTextChars": est_chars,
    }


def _sample_indices(total: int, max_samples: int = 24) -> list[int]:
    if total <= 0:
        return []
    if total <= max_samples:
        return list(range(total))
    head = list(range(min(12, total)))
    remaining_slots = max_samples - len(head)
    if remaining_slots <= 0:
        return head
    span_start = len(head)
    span_len = total - span_start
    step = span_len / remaining_slots
    sampled = list(head)
    for i in range(remaining_slots):
        idx = min(total - 1, span_start + int(i * step))
        if idx not in sampled:
            sampled.append(idx)
    return sorted(sampled)


def _extract_pdf_text_chars_from_stream(stream_bytes: bytes) -> int:
    """Count approximate text characters inside PDF content stream BT...ET text blocks."""
    chars = 0
    for bt_match in re.finditer(rb"\bBT\b(.*?)\bET\b", stream_bytes, flags=re.DOTALL):
        block = bt_match.group(1)
        # Literal strings (...) with escaped parens
        for lit in re.finditer(rb"\((?:\\.|[^\\)])*\)", block):
            inner = lit.group(0)[1:-1]
            # Remove backslash escape markers for count estimate
            cleaned = re.sub(rb"\\.", b"x", inner)
            non_ws = re.sub(rb"\s+", b"", cleaned)
            chars += len(non_ws)
        # Hex strings <...> used with Tj/TJ
        for hx in re.finditer(rb"<([0-9A-Fa-f\s]{2,})>\s*(?:Tj|'|\"|\])", block):
            hex_digits = re.sub(rb"\s+", b"", hx.group(1))
            chars += max(1, len(hex_digits) // 4)
    return chars


def _inspect_stdlib(pdf_path: Path, file_bytes: int) -> dict:
    """Pure Python standard-library PDF structural probe (zero third-party dependencies)."""
    deadline = time.monotonic() + 5.0
    read_cap = min(file_bytes, MAX_STDLIB_SCAN_BYTES)
    with open(pdf_path, "rb") as f:
        head = f.read(1024)
        hdr_match = re.search(rb"%PDF-(\d+\.\d+)", head)
        if not hdr_match:
            raise ValueError("不是有效的 PDF 文件（文件头缺少 %PDF- 标识）")
        pdf_version = hdr_match.group(1).decode("ascii", errors="replace")
        f.seek(0)
        data = f.read(read_cap)
        tail = b""
        if file_bytes > read_cap:
            f.seek(max(0, file_bytes - 1024 * 1024))
            tail = f.read(1024 * 1024)

    encrypted = bool(re.search(rb"/Encrypt\b", data) or re.search(rb"/Encrypt\b", tail))

    # Collect object streams (/ObjStm) decompressed chunks for PDF 1.5+ compressed page objects
    extra_obj_blobs: list[bytes] = []
    stream_text_chars = 0
    stream_has_text_ops = 0
    stream_inline_images = 0
    streams_inspected = 0

    for m in re.finditer(rb"(<<.{0,2048}?>>)\s*stream\r?\n", data, flags=re.DOTALL):
        if streams_inspected >= MAX_STDLIB_STREAMS or time.monotonic() > deadline:
            break
        dict_bytes = m.group(1)
        start_pos = m.end()
        end_pos = data.find(b"endstream", start_pos)
        if end_pos < 0:
            continue
        raw_stream = data[start_pos:end_pos]
        if raw_stream.endswith(b"\r\n"):
            raw_stream = raw_stream[:-2]
        elif raw_stream.endswith(b"\n"):
            raw_stream = raw_stream[:-1]
        streams_inspected += 1

        # Skip huge image streams when scanning for text/objects
        if re.search(rb"/Subtype\s*/Image\b", dict_bytes):
            continue

        is_flate = bool(re.search(rb"/FlateDecode\b", dict_bytes))
        decoded = raw_stream
        if is_flate:
            try:
                decomp = zlib.decompressobj()
                decoded = decomp.decompress(raw_stream, MAX_DECOMPRESSED_STREAM)
            except Exception:
                continue

        if re.search(rb"/Type\s*/ObjStm\b", dict_bytes):
            extra_obj_blobs.append(decoded)
        else:
            if b"BT" in decoded and b"ET" in decoded:
                c = _extract_pdf_text_chars_from_stream(decoded)
                if c > 0:
                    stream_text_chars += c
                    stream_has_text_ops += 1
            if re.search(rb"\bBI\b.*?\bID\b.*?\bEI\b", decoded, flags=re.DOTALL):
                stream_inline_images += 1

    corpus = data + b"\n" + tail + (b"\n" + b"\n".join(extra_obj_blobs) if extra_obj_blobs else b"")

    # 1. Resolve root /Catalog -> /Pages <n> <g> R -> /Count <k>
    page_count: int | None = None
    catalog_matches = list(re.finditer(rb"/Type\s*/Catalog\b.{0,2048}?/Pages\s+(\d+)\s+(\d+)\s+R", corpus, flags=re.DOTALL))
    if catalog_matches:
        obj_num = catalog_matches[-1].group(1)
        obj_gen = catalog_matches[-1].group(2)
        obj_pat = re.compile(rb"(?:^|[\r\n])\s*" + obj_num + rb"\s+" + obj_gen + rb"\s+obj\b(.*?)endobj", flags=re.DOTALL)
        obj_matches = list(obj_pat.finditer(corpus))
        if obj_matches:
            cm = re.search(rb"/Count\s+(\d+)", obj_matches[-1].group(1))
            if cm:
                page_count = int(cm.group(1))

    # 2. Fallback: max /Count inside /Type /Pages dictionaries
    if not page_count:
        counts: list[int] = []
        for pm in re.finditer(rb"<<[^<>]{0,2048}/Type\s*/Pages\b[^<>]{0,2048}>>", corpus, flags=re.DOTALL):
            cm = re.search(rb"/Count\s+(\d+)", pm.group(0))
            if cm:
                counts.append(int(cm.group(1)))
        if counts:
            page_count = max(counts)

    # 3. Fallback: count leaf /Type /Page objects
    leaf_pages = len(re.findall(rb"/Type\s*/Page(?![A-Za-z0-9_])", corpus))
    if not page_count and leaf_pages > 0:
        page_count = leaf_pages

    image_xobjects = len(re.findall(rb"/Subtype\s*/Image\b", corpus))
    total_images = image_xobjects + stream_inline_images
    has_fonts = bool(re.search(rb"/Font\b", corpus))

    sampled_pages = min(page_count or 1, max(1, stream_has_text_ops, total_images, leaf_pages or 1))
    text_pages = stream_has_text_ops if stream_has_text_ops > 0 else (1 if (stream_text_chars > 0 or (has_fonts and total_images == 0)) else 0)
    image_pages = min(sampled_pages, total_images) if total_images > 0 else 0

    content_type = _classify_content(
        page_count=page_count,
        sampled_pages=sampled_pages,
        text_pages=text_pages,
        image_pages=image_pages,
        total_text_chars=stream_text_chars,
        total_images=total_images,
    )
    if content_type == "unknown" and has_fonts and total_images == 0 and not encrypted:
        content_type = "text"

    est_tokens = _estimate_tokens(
        page_count=page_count,
        sampled_pages=sampled_pages,
        total_text_chars=stream_text_chars,
        image_pages=image_pages,
        content_type=content_type,
    )

    return {
        "pdfVersion": pdf_version,
        "encrypted": encrypted,
        "pageCount": page_count,
        "pageCountExact": False,
        "probeBackend": "stdlib",
        "sampledPages": sampled_pages,
        "textPagesSampled": text_pages,
        "imagePagesSampled": image_pages,
        "sampledTextChars": stream_text_chars,
        "sampledImageCount": total_images,
        "contentType": content_type,
        "contentTypeLabel": CONTENT_TYPE_LABELS[content_type],
        "estimatedTokens": est_tokens,
    }


def _count_pypdf_page_images(page) -> int:
    """Fast metadata-only image count on a pypdf page (avoids decoding image raster bytes)."""
    try:
        resources = page.get("/Resources")
        if resources is None:
            return 0
        if hasattr(resources, "get_object"):
            resources = resources.get_object()
        if not isinstance(resources, dict):
            return 0
        xobjects = resources.get("/XObject")
        if xobjects is None:
            return 0
        if hasattr(xobjects, "get_object"):
            xobjects = xobjects.get_object()
        if not isinstance(xobjects, dict):
            return 0
        count = 0
        for obj in xobjects.values():
            try:
                resolved = obj.get_object() if hasattr(obj, "get_object") else obj
                if isinstance(resolved, dict) and str(resolved.get("/Subtype", "")) == "/Image":
                    count += 1
            except Exception:
                continue
        return count
    except Exception:
        return 0


def _inspect_with_pypdf(pdf_path: Path) -> dict:
    with contextlib.redirect_stdout(io.StringIO()), warnings.catch_warnings():
        warnings.simplefilter("ignore")
        from pypdf import PdfReader

    with open(pdf_path, "rb") as f:
        head = f.read(1024)
    hdr_match = re.search(rb"%PDF-(\d+\.\d+)", head)
    if not hdr_match:
        raise ValueError("不是有效的 PDF 文件（文件头缺少 %PDF- 标识）")
    pdf_version = hdr_match.group(1).decode("ascii", errors="replace")

    reader = PdfReader(str(pdf_path))
    encrypted = bool(getattr(reader, "is_encrypted", False))
    if encrypted:
        try:
            reader.decrypt("")
        except Exception:
            return {
                "pdfVersion": pdf_version,
                "encrypted": True,
                "pageCount": None,
                "pageCountExact": False,
                "probeBackend": "pypdf",
                "sampledPages": 0,
                "textPagesSampled": 0,
                "imagePagesSampled": 0,
                "sampledTextChars": 0,
                "sampledImageCount": 0,
                "contentType": "unknown",
                "contentTypeLabel": CONTENT_TYPE_LABELS["unknown"],
                "estimatedTokens": {"low": 0, "high": 0, "estimatedTextChars": 0},
            }

    total_pages = len(reader.pages)
    indices = _sample_indices(total_pages, max_samples=24)
    text_pages = 0
    image_pages = 0
    total_text_chars = 0
    total_images = 0

    for idx in indices:
        page = reader.pages[idx]
        try:
            txt = page.extract_text() or ""
        except Exception:
            txt = ""
        non_ws = len(re.sub(r"\s+", "", txt))
        img_n = _count_pypdf_page_images(page)
        total_text_chars += non_ws
        total_images += img_n
        if non_ws >= 1:
            text_pages += 1
        if img_n > 0:
            image_pages += 1

    content_type = _classify_content(
        page_count=total_pages,
        sampled_pages=len(indices),
        text_pages=text_pages,
        image_pages=image_pages,
        total_text_chars=total_text_chars,
        total_images=total_images,
    )
    est_tokens = _estimate_tokens(
        page_count=total_pages,
        sampled_pages=len(indices),
        total_text_chars=total_text_chars,
        image_pages=image_pages,
        content_type=content_type,
    )
    return {
        "pdfVersion": pdf_version,
        "encrypted": encrypted,
        "pageCount": total_pages,
        "pageCountExact": True,
        "probeBackend": "pypdf",
        "sampledPages": len(indices),
        "textPagesSampled": text_pages,
        "imagePagesSampled": image_pages,
        "sampledTextChars": total_text_chars,
        "sampledImageCount": total_images,
        "contentType": content_type,
        "contentTypeLabel": CONTENT_TYPE_LABELS[content_type],
        "estimatedTokens": est_tokens,
    }


def _inspect_with_fitz(pdf_path: Path) -> dict:
    fitz = _import_pymupdf()

    with open(pdf_path, "rb") as f:
        head = f.read(1024)
    hdr_match = re.search(rb"%PDF-(\d+\.\d+)", head)
    if not hdr_match:
        raise ValueError("不是有效的 PDF 文件（文件头缺少 %PDF- 标识）")
    pdf_version = hdr_match.group(1).decode("ascii", errors="replace")

    doc = fitz.open(str(pdf_path))
    try:
        encrypted = bool(getattr(doc, "is_encrypted", False))
        if encrypted and getattr(doc, "needs_pass", False):
            return {
                "pdfVersion": pdf_version,
                "encrypted": True,
                "pageCount": None,
                "pageCountExact": False,
                "probeBackend": "pymupdf",
                "sampledPages": 0,
                "textPagesSampled": 0,
                "imagePagesSampled": 0,
                "sampledTextChars": 0,
                "sampledImageCount": 0,
                "contentType": "unknown",
                "contentTypeLabel": CONTENT_TYPE_LABELS["unknown"],
                "estimatedTokens": {"low": 0, "high": 0, "estimatedTextChars": 0},
            }
        total_pages = int(doc.page_count)
        indices = _sample_indices(total_pages, max_samples=24)
        text_pages = 0
        image_pages = 0
        total_text_chars = 0
        total_images = 0
        for idx in indices:
            page = doc.load_page(idx)
            txt = page.get_text("text") or ""
            non_ws = len(re.sub(r"\s+", "", txt))
            imgs = page.get_images(full=False) or []
            img_n = len(imgs)
            total_text_chars += non_ws
            total_images += img_n
            if non_ws >= 1:
                text_pages += 1
            if img_n > 0:
                image_pages += 1

        content_type = _classify_content(
            page_count=total_pages,
            sampled_pages=len(indices),
            text_pages=text_pages,
            image_pages=image_pages,
            total_text_chars=total_text_chars,
            total_images=total_images,
        )
        est_tokens = _estimate_tokens(
            page_count=total_pages,
            sampled_pages=len(indices),
            total_text_chars=total_text_chars,
            image_pages=image_pages,
            content_type=content_type,
        )
        return {
            "pdfVersion": pdf_version,
            "encrypted": encrypted,
            "pageCount": total_pages,
            "pageCountExact": True,
            "probeBackend": "pymupdf",
            "sampledPages": len(indices),
            "textPagesSampled": text_pages,
            "imagePagesSampled": image_pages,
            "sampledTextChars": total_text_chars,
            "sampledImageCount": total_images,
            "contentType": content_type,
            "contentTypeLabel": CONTENT_TYPE_LABELS[content_type],
            "estimatedTokens": est_tokens,
        }
    finally:
        doc.close()


def evaluate_risk(
    file_bytes: int,
    base64_bytes: int,
    page_count: int | None,
    content_type: str,
    accumulated_refs: int = 1,
    accumulated_bytes: int = 0,
    accumulated_pages: int = 0,
    thresholds: dict | None = None,
) -> dict:
    th = resolve_thresholds(thresholds)
    warn_bytes = int(th["warnMb"] * 1024 * 1024)
    high_bytes = int(th["highRiskMb"] * 1024 * 1024)
    scanned_warn_bytes = int(th["scannedWarnMb"] * 1024 * 1024)
    scanned_high_bytes = int(th["scannedHighRiskMb"] * 1024 * 1024)
    warn_acc_bytes = int(th["warnAccumulatedMb"] * 1024 * 1024)
    high_acc_bytes = int(th["highRiskAccumulatedMb"] * 1024 * 1024)

    level = "safe"
    reasons: list[str] = []

    def bump(new_level: str, reason: str) -> None:
        nonlocal level
        order = {"safe": 0, "warn": 1, "high_risk": 2}
        if order[new_level] > order[level]:
            level = new_level
        reasons.append(reason)

    if file_bytes > high_bytes:
        bump(
            "high_risk",
            f"单文件体积 {format_size_human(file_bytes)}（Base64 约 {format_size_human(base64_bytes)}）"
            f"超过高风险参考线 {th['highRiskMb']:g} MB",
        )
    elif file_bytes > warn_bytes:
        bump(
            "warn",
            f"单文件体积 {format_size_human(file_bytes)}（Base64 约 {format_size_human(base64_bytes)}）"
            f"超过预警参考线 {th['warnMb']:g} MB",
        )

    if page_count is not None:
        if page_count > th["highRiskPages"]:
            bump("high_risk", f"总页数 {page_count} 页超过高风险参考线 {th['highRiskPages']} 页")
        elif page_count > th["warnPages"]:
            bump("warn", f"总页数 {page_count} 页超过预警参考线 {th['warnPages']} 页")

    if content_type == "scanned":
        if (page_count is not None and page_count > th["scannedHighRiskPages"]) or file_bytes > scanned_high_bytes:
            bump(
                "high_risk",
                f"检测到扫描型 PDF（{page_count or '未知'} 页 / {format_size_human(file_bytes)}），"
                "按页视觉编码载荷与溢出风险显著偏高",
            )
        elif (page_count is not None and page_count > th["scannedWarnPages"]) or file_bytes > scanned_warn_bytes:
            bump(
                "warn",
                f"检测到扫描型 PDF（{page_count or '未知'} 页 / {format_size_human(file_bytes)}），"
                "建议按小页窗切片读取以降低图像载荷",
            )

    eff_acc_refs = max(1, int(accumulated_refs or 1))
    eff_acc_bytes = max(file_bytes, int(accumulated_bytes or 0))
    eff_acc_pages = max(page_count or 0, int(accumulated_pages or 0))

    if eff_acc_refs >= th["highRiskAccumulatedRefs"]:
        bump(
            "high_risk",
            f"本会话累计引用 PDF 已达 {eff_acc_refs} 份（参考线 {th['highRiskAccumulatedRefs']} 份），"
            "多份附件叠加易触发会话载荷溢出",
        )
    elif eff_acc_refs >= th["warnAccumulatedRefs"]:
        bump(
            "warn",
            f"本会话累计引用 PDF 已达 {eff_acc_refs} 份（预警线 {th['warnAccumulatedRefs']} 份），"
            "建议控制单会话内大 PDF 累计引用数",
        )

    if eff_acc_refs > 1:
        if eff_acc_bytes > high_acc_bytes:
            bump(
                "high_risk",
                f"本会话累计 PDF 原始体积约 {format_size_human(eff_acc_bytes)}"
                f"（Base64 约 {format_size_human(base64_encoded_size(eff_acc_bytes))}），"
                f"超过累计高风险参考线 {th['highRiskAccumulatedMb']:g} MB",
            )
        elif eff_acc_bytes > warn_acc_bytes:
            bump(
                "warn",
                f"本会话累计 PDF 原始体积约 {format_size_human(eff_acc_bytes)}，"
                f"超过累计预警参考线 {th['warnAccumulatedMb']:g} MB",
            )
        if eff_acc_pages > th["highRiskAccumulatedPages"]:
            bump("high_risk", f"本会话累计 PDF 页数约 {eff_acc_pages} 页，超过累计高风险参考线 {th['highRiskAccumulatedPages']} 页")
        elif eff_acc_pages > th["warnAccumulatedPages"]:
            bump("warn", f"本会话累计 PDF 页数约 {eff_acc_pages} 页，超过累计预警参考线 {th['warnAccumulatedPages']} 页")

    if content_type == "scanned" or level == "high_risk":
        batch = 5
    elif content_type == "mixed" or level == "warn":
        batch = 10
    else:
        batch = 15

    if page_count is not None and page_count > 0:
        end_p = min(page_count, batch)
        suggested_range = f"1-{end_p}" if end_p > 1 else "1"
    else:
        suggested_range = f"1-{batch}"

    return {
        "riskLevel": level,
        "riskReasons": reasons,
        "thresholdDisclaimer": THRESHOLD_DISCLAIMER,
        "thresholds": th,
        "recommendedBatchSize": batch,
        "suggestedRange": suggested_range,
        "accumulated": {
            "refs": eff_acc_refs,
            "bytes": eff_acc_bytes,
            "base64Bytes": base64_encoded_size(eff_acc_bytes),
            "pages": eff_acc_pages,
        },
    }


def inspect_pdf(
    pdf_path_str: str,
    *,
    disable_libs: bool = False,
    accumulated_refs: int = 1,
    accumulated_bytes: int = 0,
    accumulated_pages: int = 0,
    thresholds: dict | None = None,
) -> dict:
    pdf_path = Path(pdf_path_str).expanduser().resolve()
    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF 文件不存在: {pdf_path}")
    if not pdf_path.is_file():
        raise ValueError(f"目标路径不是常规文件: {pdf_path}")

    st = pdf_path.stat()
    file_bytes = int(st.st_size)
    b64_bytes = base64_encoded_size(file_bytes)
    backends = _detect_available_backends(disable_libs=disable_libs)

    probe: dict | None = None
    probe_errors: list[str] = []
    if not disable_libs:
        if "pypdf" in backends:
            try:
                probe = _inspect_with_pypdf(pdf_path)
            except Exception as e:
                probe_errors.append(f"pypdf: {e}")
        if probe is None and "pymupdf" in backends:
            try:
                probe = _inspect_with_fitz(pdf_path)
            except Exception as e:
                probe_errors.append(f"pymupdf: {e}")
    if probe is None:
        probe = _inspect_stdlib(pdf_path, file_bytes)

    risk = evaluate_risk(
        file_bytes=file_bytes,
        base64_bytes=b64_bytes,
        page_count=probe.get("pageCount"),
        content_type=probe.get("contentType", "unknown"),
        accumulated_refs=accumulated_refs,
        accumulated_bytes=accumulated_bytes,
        accumulated_pages=accumulated_pages,
        thresholds=thresholds,
    )

    suggested_cmd = f'node cli.js pdf-check "{pdf_path}" --pages {risk["suggestedRange"]} --extract'

    return {
        "ok": True,
        "path": str(pdf_path),
        "fileName": pdf_path.name,
        "isSlicedCopy": is_sliced_pdf_path(pdf_path),
        "fileBytes": file_bytes,
        "fileMB": round_mb(file_bytes),
        "base64Bytes": b64_bytes,
        "base64MB": round_mb(b64_bytes),
        "base64OverheadRatio": round(b64_bytes / file_bytes, 4) if file_bytes > 0 else 1.0,
        "availableBackends": backends,
        "probeWarnings": probe_errors,
        **probe,
        **risk,
        "suggestedCommand": suggested_cmd,
    }


def _slice_with_pypdf(pdf_path: Path, pages: list[int], tmp_path: Path) -> str:
    with contextlib.redirect_stdout(io.StringIO()), warnings.catch_warnings():
        warnings.simplefilter("ignore")
        from pypdf import PdfReader, PdfWriter

    reader = PdfReader(str(pdf_path))
    if getattr(reader, "is_encrypted", False):
        try:
            if reader.decrypt("") == 0:
                raise ValueError("PDF 已加密且需要密码，无法无损切片")
        except ValueError:
            raise
        except Exception as e:
            raise ValueError(f"加密 PDF 解密失败: {e}") from e
    total = len(reader.pages)
    for p in pages:
        if p < 1 or p > total:
            raise ValueError(f"请求页码 {p} 超出 PDF 总页数 {total}（合法范围 1-{total}）")
    writer = PdfWriter()
    for p in pages:
        writer.add_page(reader.pages[p - 1])
    try:
        meta = dict(reader.metadata or {})
        meta["/Keywords"] = f"{meta.get('/Keywords', '')} ag-pdf-guard-slice".strip()
        writer.add_metadata(meta)
    except Exception:
        pass
    with open(tmp_path, "wb") as out_f:
        writer.write(out_f)
    return "pypdf"


def _slice_with_fitz(pdf_path: Path, pages: list[int], tmp_path: Path) -> str:
    fitz = _import_pymupdf()

    src = fitz.open(str(pdf_path))
    try:
        if getattr(src, "needs_pass", False):
            raise ValueError("PDF 已加密且需要密码，无法无损切片")
        total = int(src.page_count)
        for p in pages:
            if p < 1 or p > total:
                raise ValueError(f"请求页码 {p} 超出 PDF 总页数 {total}（合法范围 1-{total}）")
        dst = fitz.open()
        try:
            for p in pages:
                dst.insert_pdf(src, from_page=p - 1, to_page=p - 1)
            dst.save(str(tmp_path), garbage=0, deflate=False)
        finally:
            dst.close()
    finally:
        src.close()
    return "pymupdf"


def _slice_with_pypdf2(pdf_path: Path, pages: list[int], tmp_path: Path) -> str:
    with contextlib.redirect_stdout(io.StringIO()), warnings.catch_warnings():
        warnings.simplefilter("ignore")
        from PyPDF2 import PdfReader, PdfWriter

    reader = PdfReader(str(pdf_path))
    if getattr(reader, "is_encrypted", False):
        try:
            if reader.decrypt("") == 0:
                raise ValueError("PDF 已加密且需要密码，无法无损切片")
        except ValueError:
            raise
        except Exception as e:
            raise ValueError(f"加密 PDF 解密失败: {e}") from e
    total = len(reader.pages)
    for p in pages:
        if p < 1 or p > total:
            raise ValueError(f"请求页码 {p} 超出 PDF 总页数 {total}（合法范围 1-{total}）")
    writer = PdfWriter()
    for p in pages:
        writer.add_page(reader.pages[p - 1])
    with open(tmp_path, "wb") as out_f:
        writer.write(out_f)
    return "PyPDF2"


def slice_pdf_lossless(
    pdf_path_str: str,
    page_spec: str | None,
    *,
    out_dir: str | None = None,
    disable_libs: bool = False,
    inspection: dict | None = None,
) -> dict:
    pdf_path = Path(pdf_path_str).expanduser().resolve()
    info = inspection if inspection is not None else inspect_pdf(str(pdf_path), disable_libs=disable_libs)
    total_pages = info.get("pageCount")

    effective_spec = page_spec.strip() if isinstance(page_spec, str) and page_spec.strip() else info.get("suggestedRange", "1-5")
    pages = parse_page_spec(effective_spec, total_pages=total_pages)

    backends = _detect_available_backends(disable_libs=disable_libs)
    if not backends:
        return {
            "ok": False,
            "degraded": True,
            "reason": "missing_pdf_library",
            "requestedPages": pages,
            "pageSpec": effective_spec,
            "originalUntouched": True,
            "message": "未检测到 pypdf 或 pymupdf 切片依赖，已安全降级为只检不切，原 PDF 文件未做任何修改。",
            "installHint": "pip install pypdf  (或 pip install pymupdf)",
        }

    target_dir = Path(out_dir).expanduser().resolve() if out_dir else default_slice_dir()
    target_dir.mkdir(parents=True, exist_ok=True)
    out_path = compute_slice_output_path(pdf_path, pages, out_dir=target_dir)
    if out_path.resolve() == pdf_path.resolve():
        raise ValueError("切片输出路径不得与原 PDF 路径相同")

    tmp_path = target_dir / f".{out_path.name}.{os.getpid()}.{time.monotonic_ns()}.tmp"
    used_backend = None
    last_err: Exception | None = None
    try:
        for backend in backends:
            try:
                if backend == "pypdf":
                    used_backend = _slice_with_pypdf(pdf_path, pages, tmp_path)
                elif backend == "pymupdf":
                    used_backend = _slice_with_fitz(pdf_path, pages, tmp_path)
                elif backend == "PyPDF2":
                    used_backend = _slice_with_pypdf2(pdf_path, pages, tmp_path)
                if used_backend:
                    break
            except ValueError:
                raise
            except Exception as e:
                last_err = e
                try:
                    tmp_path.unlink(missing_ok=True)
                except OSError:
                    pass

        if not used_backend:
            return {
                "ok": False,
                "degraded": True,
                "reason": "slice_backend_failed",
                "requestedPages": pages,
                "pageSpec": effective_spec,
                "originalUntouched": True,
                "message": f"切片后端执行失败，已降级为只检不切（原 PDF 未修改）: {last_err}",
                "installHint": "pip install -U pypdf",
            }

        os.replace(tmp_path, out_path)
    finally:
        try:
            if tmp_path.exists():
                tmp_path.unlink()
        except OSError:
            pass

    slice_info = inspect_pdf(str(out_path), disable_libs=disable_libs)
    return {
        "ok": True,
        "degraded": False,
        "backend": used_backend,
        "originalPath": str(pdf_path),
        "originalUntouched": True,
        "outputPath": str(out_path),
        "pageSpec": effective_spec,
        "pages": pages,
        "pageCount": slice_info.get("pageCount") or len(pages),
        "fileBytes": slice_info.get("fileBytes", 0),
        "fileMB": slice_info.get("fileMB", 0.0),
        "base64Bytes": slice_info.get("base64Bytes", 0),
        "base64MB": slice_info.get("base64MB", 0.0),
        "riskLevel": slice_info.get("riskLevel", "safe"),
    }


def _is_reg_nosym(p: Path) -> bool:
    try:
        if p.is_symlink() or p.parent.is_symlink():
            return False
        return stat.S_ISREG(p.lstat().st_mode)
    except OSError:
        return False


def _scan_transcript_pdf_refs(transcript_path_raw: object, current_pdf: Path) -> tuple[int, int]:
    """Bounded read-only scan of transcript.jsonl to count previously referenced PDFs."""
    if not isinstance(transcript_path_raw, str) or not transcript_path_raw.strip():
        return 1, 0
    tp = Path(transcript_path_raw.strip())
    if not _is_reg_nosym(tp):
        return 1, 0
    seen_pdfs: set[str] = set()
    try:
        cur_key = str(current_pdf.resolve()).lower()
    except OSError:
        cur_key = str(current_pdf).lower()
    seen_pdfs.add(cur_key)

    total_bytes = 0
    try:
        total_bytes = current_pdf.stat().st_size
    except OSError:
        pass

    deadline = time.monotonic() + 0.6
    try:
        with open(tp, "rb") as f:
            size = os.fstat(f.fileno()).st_size
            # Read up to last 4 MB for fast bounded hook latency
            if size > 4 * 1024 * 1024:
                f.seek(size - 4 * 1024 * 1024)
                f.readline()
            for idx, raw_line in enumerate(f):
                if (idx & 63) == 0 and time.monotonic() > deadline:
                    break
                if b".pdf" not in raw_line.lower():
                    continue
                try:
                    rec = json.loads(raw_line.decode("utf-8", errors="replace"))
                except Exception:
                    continue
                tcs = rec.get("tool_calls") if isinstance(rec, dict) else None
                if not isinstance(tcs, list):
                    continue
                for tc in tcs:
                    if not isinstance(tc, dict):
                        continue
                    tname = str(tc.get("name") or (tc.get("function") or {}).get("name") or "").lower()
                    if tname not in PDF_READ_TOOLS:
                        continue
                    targs = tc.get("args") or tc.get("arguments") or tc.get("input") or {}
                    if isinstance(targs, str):
                        try:
                            targs = json.loads(targs)
                        except Exception:
                            targs = {}
                    if not isinstance(targs, dict):
                        continue
                    raw_p = next((targs[k] for k in PATH_KEYS if isinstance(targs.get(k), str) and targs[k].strip()), "")
                    if not raw_p or not raw_p.strip().lower().endswith(".pdf"):
                        continue
                    p_obj = Path(raw_p.strip())
                    try:
                        key = str(p_obj.resolve()).lower()
                    except OSError:
                        key = raw_p.strip().lower()
                    if key not in seen_pdfs:
                        seen_pdfs.add(key)
                        try:
                            if p_obj.is_file():
                                total_bytes += p_obj.stat().st_size
                        except OSError:
                            pass
    except Exception:
        return len(seen_pdfs), total_bytes

    return len(seen_pdfs), total_bytes


def _extract_hook_pdf_path(payload: dict) -> tuple[str, Path | None, dict]:
    tc = payload.get("toolCall")
    if not isinstance(tc, dict):
        return "", None, {}
    tool_name = str(tc.get("name") or "").strip().lower()
    args = tc.get("args")
    if isinstance(args, str):
        try:
            args = json.loads(args)
        except Exception:
            args = {}
    if not isinstance(args, dict):
        return tool_name, None, {}

    raw_path = next((args[k].strip() for k in PATH_KEYS if isinstance(args.get(k), str) and args[k].strip()), "")
    if not raw_path or not raw_path.lower().endswith(".pdf"):
        return tool_name, None, args

    p = Path(raw_path).expanduser()
    if not p.is_absolute():
        cwd = payload.get("cwd")
        if isinstance(cwd, str) and cwd.strip():
            p = Path(cwd.strip()) / p
    try:
        p = p.resolve()
    except OSError:
        pass
    return tool_name, p, args


def handle_pre_tool_use_hook(raw_stdin: str) -> dict:
    """Handle Antigravity PreToolUse hook payload. Strictly emits protojson-valid keys only."""
    cleaned = (raw_stdin or "").lstrip("\ufeff").strip()
    if not cleaned:
        return {}
    try:
        payload = json.loads(cleaned)
    except Exception:
        return {}
    if not isinstance(payload, dict):
        return {}

    tool_name, pdf_path, args = _extract_hook_pdf_path(payload)
    if pdf_path is None:
        return {}
    if tool_name and tool_name not in PDF_READ_TOOLS:
        return {}
    if not pdf_path.exists() or not pdf_path.is_file():
        return {}
    if is_sliced_pdf_path(pdf_path):
        return {"decision": "allow"}

    acc_refs, acc_bytes = _scan_transcript_pdf_refs(payload.get("transcriptPath"), pdf_path)

    try:
        report = inspect_pdf(
            str(pdf_path),
            accumulated_refs=acc_refs,
            accumulated_bytes=acc_bytes,
        )
    except Exception:
        # User PreToolUse hooks fail open on unexpected inspection errors
        return {}

    risk_level = report.get("riskLevel", "safe")
    if risk_level == "safe":
        return {"decision": "allow"}

    suggested_range = report.get("suggestedRange", "1-5")
    batch_size = int(report.get("recommendedBatchSize") or 5)
    total_pages = report.get("pageCount")

    # Check if caller explicitly passed DocumentOptions page window
    doc_opts = args.get("DocumentOptions") if isinstance(args.get("DocumentOptions"), dict) else {}
    req_start = doc_opts.get("StartPage")
    req_end = doc_opts.get("EndPage")
    page_window_note = ""
    if isinstance(req_start, int) and not isinstance(req_start, bool) and req_start >= 1:
        max_p = total_pages if (isinstance(total_pages, int) and total_pages > 0) else req_start + batch_size - 1
        clamped_start = min(req_start, max_p)
        if isinstance(req_end, int) and not isinstance(req_end, bool) and req_end >= clamped_start:
            page_window_note = f"（当前请求页窗: 第 {req_start}-{req_end} 页）"
            clamped_end = min(req_end, clamped_start + batch_size - 1, max_p)
        else:
            page_window_note = f"（当前请求起始页: 第 {req_start} 页）"
            clamped_end = min(clamped_start + batch_size - 1, max_p)
        suggested_range = f"{clamped_start}-{clamped_end}" if clamped_end > clamped_start else str(clamped_start)

    try:
        suggested_pages = parse_page_spec(suggested_range, total_pages=total_pages)
    except Exception:
        suggested_pages = [1]
    suggested_slice_path = compute_slice_output_path(pdf_path, suggested_pages)
    slice_exists = suggested_slice_path.exists() and suggested_slice_path.is_file()

    reasons_str = "；".join(report.get("riskReasons") or [])
    level_badge = "HIGH_RISK" if risk_level == "high_risk" else "WARN"
    pages_desc = f"{report['pageCount']} 页" if report.get("pageCount") is not None else "未知页数"

    lines = [
        f"[PDF 防溢出保护 | {level_badge}] 检测到直接读取大体积/高风险 PDF: {pdf_path.name}{page_window_note}",
        f"• 文件指标: 原始 {format_size_human(report['fileBytes'])} / Base64 传输约 {format_size_human(report['base64Bytes'])} / {pages_desc} / 类型: {report['contentTypeLabel']}",
        f"• 风险说明: {reasons_str}",
        f"• 阈值说明: {THRESHOLD_DISCLAIMER}",
    ]
    if slice_exists:
        lines.append(f"• 发现已有安全切片副本，建议直接改用 read_file 读取该副本: {suggested_slice_path}")
    else:
        lines.append(
            f"• 建议先无损按页切片（绝不修改原 PDF）: node cli.js pdf-check \"{pdf_path}\" --pages {suggested_range} --extract"
        )
        lines.append(f"• 切片副本默认输出路径: {suggested_slice_path}（读取 .agslice.pdf 副本将直接放行）")

    high_decision = os.environ.get("AG_PDF_GUARD_HIGH_RISK_DECISION", "deny").strip().lower()
    if high_decision not in ("allow", "ask", "deny", "force_ask"):
        high_decision = "deny"
    warn_decision = os.environ.get("AG_PDF_GUARD_WARN_DECISION", "ask").strip().lower()
    if warn_decision not in ("allow", "ask", "deny", "force_ask"):
        warn_decision = "ask"

    decision = high_decision if risk_level == "high_risk" else warn_decision
    return {
        "decision": decision,
        "reason": "\n".join(lines),
    }


def _build_cli_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="PDF overflow guard & lossless page slicer")
    sub = parser.add_subparsers(dest="command")

    p_inspect = sub.add_parser("inspect", help="Inspect PDF metrics and overflow risk")
    p_inspect.add_argument("pdf_path")
    p_inspect.add_argument("--pages", default=None)
    p_inspect.add_argument("--extract", action="store_true")
    p_inspect.add_argument("--out-dir", default=None)
    p_inspect.add_argument("--refs", type=int, default=1)
    p_inspect.add_argument("--accumulated-bytes", type=int, default=0)
    p_inspect.add_argument("--accumulated-pages", type=int, default=0)
    p_inspect.add_argument("--no-pdf-libs", action="store_true")
    p_inspect.add_argument("--warn-mb", type=float, default=None)
    p_inspect.add_argument("--high-risk-mb", type=float, default=None)
    p_inspect.add_argument("--warn-pages", type=int, default=None)
    p_inspect.add_argument("--high-risk-pages", type=int, default=None)

    p_hook = sub.add_parser("hook", help="Run as Antigravity PreToolUse hook reading JSON from stdin")
    p_hook.add_argument("--no-pdf-libs", action="store_true")
    return parser


def main(argv: list[str] | None = None) -> int:
    args_list = list(sys.argv[1:] if argv is None else argv)
    real_stdout = sys.stdout

    # Default mode with no args (or --hook): PreToolUse hook reading JSON from stdin
    if not args_list or args_list == ["--hook"]:
        raw = sys.stdin.read() if sys.stdin else ""
        with contextlib.redirect_stdout(io.StringIO()), warnings.catch_warnings():
            warnings.simplefilter("ignore")
            result = handle_pre_tool_use_hook(raw)
        real_stdout.write(json.dumps(result, ensure_ascii=False) + "\n")
        return 0

    parser = _build_cli_parser()
    ns = parser.parse_args(args_list)

    if ns.command == "hook":
        if ns.no_pdf_libs:
            os.environ["AG_PDF_GUARD_DISABLE_LIBS"] = "1"
        raw = sys.stdin.read() if sys.stdin else ""
        with contextlib.redirect_stdout(io.StringIO()), warnings.catch_warnings():
            warnings.simplefilter("ignore")
            result = handle_pre_tool_use_hook(raw)
        real_stdout.write(json.dumps(result, ensure_ascii=False) + "\n")
        return 0

    if ns.command == "inspect":
        overrides = {
            "warnMb": ns.warn_mb,
            "highRiskMb": ns.high_risk_mb,
            "warnPages": ns.warn_pages,
            "highRiskPages": ns.high_risk_pages,
        }
        try:
            with contextlib.redirect_stdout(io.StringIO()), warnings.catch_warnings():
                warnings.simplefilter("ignore")
                report = inspect_pdf(
                    ns.pdf_path,
                    disable_libs=bool(ns.no_pdf_libs),
                    accumulated_refs=ns.refs,
                    accumulated_bytes=ns.accumulated_bytes,
                    accumulated_pages=ns.accumulated_pages,
                    thresholds=overrides,
                )
                if ns.pages:
                    parsed_pages = parse_page_spec(ns.pages, total_pages=report.get("pageCount"))
                    report["requestedPages"] = parsed_pages
                    report["requestedPageSpec"] = ns.pages
                if ns.extract:
                    report["extract"] = slice_pdf_lossless(
                        ns.pdf_path,
                        ns.pages,
                        out_dir=ns.out_dir,
                        disable_libs=bool(ns.no_pdf_libs),
                        inspection=report,
                    )
            real_stdout.write(json.dumps(report, ensure_ascii=False) + "\n")
            return 0
        except Exception as e:
            err_payload = {
                "ok": False,
                "error": str(e),
                "errorType": type(e).__name__,
            }
            real_stdout.write(json.dumps(err_payload, ensure_ascii=False) + "\n")
            return 1

    return 2


if __name__ == "__main__":
    raise SystemExit(main())
