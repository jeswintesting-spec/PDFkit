from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import FileResponse
import shutil
import os
import subprocess
from pathlib import Path
from PIL import Image
import glob
import uuid

# PDF processing libraries
from PyPDF2 import PdfMerger, PdfReader, PdfWriter
import pikepdf
from PIL import Image
from pdf2docx import Converter

app = FastAPI(
    title="PDF Toolkit API",
    description="Backend API for PDF manipulation (merge, split, compress, rotate, extract, image‑to‑pdf, watermark, protect)",
    version="0.1.0",
)

# Allow frontend (port 3000) to call API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, restrict this
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

# Temp directory for uploaded and generated files
BASE_DIR = Path(__file__).parent
TMP_DIR = BASE_DIR / "tmp"
TMP_DIR.mkdir(exist_ok=True)

def _save_upload(upload: UploadFile) -> Path:
    suffix = Path(upload.filename).suffix
    dest = TMP_DIR / f"{uuid.uuid4()}{suffix}"
    with dest.open("wb") as out_file:
        shutil.copyfileobj(upload.file, out_file)
    return dest

@app.post("/api/merge")
async def merge_pdfs(files: list[UploadFile] = File(...)):
    if len(files) < 1:
        raise HTTPException(status_code=400, detail="At least one PDF file is required.")
    new_pdf = pikepdf.Pdf.new()
    temp_paths = []
    for f in files:
        path = _save_upload(f)
        temp_paths.append(path)
        with pikepdf.Pdf.open(str(path)) as pdf:
            new_pdf.pages.extend(pdf.pages)
    output_path = TMP_DIR / f"{uuid.uuid4()}.pdf"
    new_pdf.save(str(output_path))
    # Cleanup uploaded files
    for p in temp_paths:
        p.unlink(missing_ok=True)
    return FileResponse(str(output_path), media_type="application/pdf", filename="merged.pdf")

@app.post("/api/split")
async def split_pdf(file: UploadFile = File(...), pages: str = Form("")):
    # pages param example: "1-3,5,7-9"
    path = _save_upload(file)
    with pikepdf.Pdf.open(str(path)) as pdf:
        total_pages = len(pdf.pages)
        if not pages:
            # split into single‑page PDFs and return as ZIP
            import zipfile
            zip_path = TMP_DIR / f"{uuid.uuid4()}_split.zip"
            with zipfile.ZipFile(zip_path, 'w') as zipf:
                for i in range(total_pages):
                    new_pdf = pikepdf.Pdf.new()
                    new_pdf.pages.append(pdf.pages[i])
                    out_path = TMP_DIR / f"page_{i+1}.pdf"
                    new_pdf.save(str(out_path))
                    zipf.write(out_path, f"page_{i+1}.pdf")
                    out_path.unlink(missing_ok=True)
            return FileResponse(str(zip_path), media_type="application/zip", filename="split_pages.zip")
        else:
            # extract selected ranges into a single new PDF
            new_pdf = pikepdf.Pdf.new()
            parts = pages.split(",")
            for part in parts:
                if "-" in part:
                    start, end = map(int, part.split("-"))
                else:
                    start = end = int(part)
                for p in range(start - 1, min(end, total_pages)):
                    new_pdf.pages.append(pdf.pages[p])
            
            out_path = TMP_DIR / f"{uuid.uuid4()}_extracted.pdf"
            new_pdf.save(str(out_path))
            
            return FileResponse(str(out_path), media_type="application/pdf", filename="extracted.pdf")

@app.post("/api/organize")
async def organize_pdf(file: UploadFile = File(...), pages: str = Form(...)):
    # pages param example: "3,1,4,2"
    path = _save_upload(file)
    with pikepdf.Pdf.open(str(path)) as pdf:
        new_pdf = pikepdf.Pdf.new()
        parts = pages.split(",")
        for part in parts:
            p = int(part.strip()) - 1
            if 0 <= p < len(pdf.pages):
                new_pdf.pages.append(pdf.pages[p])
        
        out_path = TMP_DIR / f"{uuid.uuid4()}_organized.pdf"
        new_pdf.save(str(out_path))
        
        return FileResponse(str(out_path), media_type="application/pdf", filename="organized.pdf")

@app.post("/api/compress")
async def compress_pdf(file: UploadFile = File(...), target_size_mb: str = Form("1")):
    path = _save_upload(file)
    target_bytes = float(target_size_mb) * 1024 * 1024
    out_path = TMP_DIR / f"{uuid.uuid4()}_compressed.pdf"
    
    # If already smaller, just return it
    if os.path.getsize(path) <= target_bytes:
        shutil.copy(path, out_path)
        return FileResponse(str(out_path), media_type="application/pdf", filename="compressed.pdf")

    # Ghostscript quality settings from best to worst
    settings = ["/printer", "/ebook", "/screen"]
    
    for setting in settings:
        cmd = [
            "gs", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.4",
            f"-dPDFSETTINGS={setting}", "-dNOPAUSE", "-dQUIET", "-dBATCH",
            f"-sOutputFile={out_path}", str(path)
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if out_path.exists() and os.path.getsize(out_path) <= target_bytes:
            return FileResponse(str(out_path), media_type="application/pdf", filename="compressed.pdf")
            
    # If still not small enough, iteratively force aggressive image downsampling
    for dpi in [50, 30, 15]:
        cmd = [
            "gs", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.4",
            "-dDownsampleColorImages=true", f"-dColorImageResolution={dpi}",
            "-dDownsampleGrayImages=true", f"-dGrayImageResolution={dpi}",
            "-dDownsampleMonoImages=true", f"-dMonoImageResolution={dpi}",
            "-dNOPAUSE", "-dQUIET", "-dBATCH",
            f"-sOutputFile={out_path}", str(path)
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if out_path.exists() and os.path.getsize(out_path) <= target_bytes:
            return FileResponse(str(out_path), media_type="application/pdf", filename="compressed.pdf")

    # If it's STILL too big, just return the most compressed one we have
    return FileResponse(str(out_path), media_type="application/pdf", filename="compressed.pdf")

@app.post("/api/rotate")
async def rotate_pdf(file: UploadFile = File(...), pages: str = Form(...), angle: int = Form(...)):
    # pages = "all" or "1,3,4"
    # angle = 90, 180, 270
    path = _save_upload(file)
    with pikepdf.Pdf.open(str(path)) as pdf:
        if pages == "all":
            target_indices = range(len(pdf.pages))
        else:
            target_indices = [int(p.strip()) - 1 for p in pages.split(",") if p.strip().isdigit()]

        for i in target_indices:
            if 0 <= i < len(pdf.pages):
                page = pdf.pages[i]
                current_rotation = int(page.get("/Rotate", 0))
                page.Rotate = (current_rotation + angle) % 360

        out_path = TMP_DIR / f"{uuid.uuid4()}_rotated.pdf"
        pdf.save(str(out_path))
        
        return FileResponse(str(out_path), media_type="application/pdf", filename="rotated.pdf")

@app.post("/api/img2pdf")
async def img_to_pdf(files: list[UploadFile] = File(...)):
    if not files:
        raise HTTPException(status_code=400, detail="No files provided")
    
    images = []
    temp_paths = []
    for f in files:
        path = _save_upload(f)
        temp_paths.append(path)
        try:
            img = Image.open(path).convert("RGB")
            images.append(img)
        except Exception:
            pass # ignore invalid images
            
    if not images:
        raise HTTPException(status_code=400, detail="No valid images provided")
        
    out_path = TMP_DIR / f"{uuid.uuid4()}_img2pdf.pdf"
    images[0].save(str(out_path), save_all=True, append_images=images[1:])
    
    # Cleanup uploaded files
    for p in temp_paths:
        p.unlink(missing_ok=True)
        
    return FileResponse(str(out_path), media_type="application/pdf", filename="converted.pdf")

@app.post("/api/pdf2word")
async def pdf_to_word(file: UploadFile = File(...)):
    path = _save_upload(file)
    output_path = TMP_DIR / f"{uuid.uuid4()}.docx"
    
    try:
        cv = Converter(str(path))
        cv.convert(str(output_path), start=0, end=None)
        cv.close()
    except Exception as e:
        path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=str(e))
        
    path.unlink(missing_ok=True)
    return FileResponse(
        str(output_path), 
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document", 
        filename="converted.docx"
    )

@app.post("/api/pdf2img")
async def pdf_to_img(file: UploadFile = File(...), pages: str = Form(...)):
    # pages = "1" or "1,2,5" or "1-5" or "all"
    path = _save_upload(file)
    
    # Extract the selected pages into a temp PDF
    with pikepdf.Pdf.open(str(path)) as pdf:
        new_pdf = pikepdf.Pdf.new()
        
        target_indices = []
        if pages == "all":
            target_indices = list(range(len(pdf.pages)))
        elif "-" in pages:
            parts = pages.split("-")
            start = int(parts[0]) - 1
            end = int(parts[1]) - 1
            target_indices = list(range(start, min(end + 1, len(pdf.pages))))
        else:
            for p in pages.split(","):
                if p.strip().isdigit():
                    target_indices.append(int(p.strip()) - 1)
        
        for i in target_indices:
            if 0 <= i < len(pdf.pages):
                new_pdf.pages.append(pdf.pages[i])
                
        temp_pdf_path = TMP_DIR / f"{uuid.uuid4()}_temp.pdf"
        new_pdf.save(str(temp_pdf_path))
        
    # Use Ghostscript to convert that temp PDF into images
    uuid_prefix = str(uuid.uuid4())
    out_prefix = str(TMP_DIR / f"{uuid_prefix}_page_%03d.jpg")
    cmd = [
        "gs", "-dNOPAUSE", "-dBATCH", "-sDEVICE=jpeg", "-r150",
        f"-sOutputFile={out_prefix}", str(temp_pdf_path)
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    
    # Zip all generated images
    import zipfile
    zip_path = TMP_DIR / f"{uuid_prefix}_images.zip"
    generated_images = sorted(glob.glob(str(TMP_DIR / f"{uuid_prefix}_page_*.jpg")))
    
    if len(generated_images) == 1:
        # Just return the single image directly
        return FileResponse(generated_images[0], media_type="image/jpeg", filename="page.jpg")
        
    with zipfile.ZipFile(zip_path, 'w') as zipf:
        for idx, img_path in enumerate(generated_images):
            zipf.write(img_path, f"page_{idx+1}.jpg")
            
    return FileResponse(str(zip_path), media_type="application/zip", filename="converted_images.zip")

import json
import fitz  # PyMuPDF

@app.post("/api/edit")
async def edit_pdf(file: UploadFile = File(...), annotations: str = Form("[]")):
    try:
        anns = json.loads(annotations)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid annotations JSON.")
        
    path = _save_upload(file)
    doc = fitz.open(str(path))
    
    # Process annotations page by page
    for ann in anns:
        page_num = ann.get("page", 1) - 1
        if page_num < 0 or page_num >= len(doc):
            continue
            
        page = doc[page_num]
        rect = page.rect
        
        # Convert percentages to points
        x = (ann.get("x", 0) / 100.0) * rect.width
        y = (ann.get("y", 0) / 100.0) * rect.height
        w = (ann.get("width", 0) / 100.0) * rect.width
        h = (ann.get("height", 0) / 100.0) * rect.height
        
        annot_rect = fitz.Rect(x, y, x + w, y + h)
        
        color_hex = ann.get("color", "#000000").lstrip("#")
        try:
            r = int(color_hex[0:2], 16) / 255.0
            g = int(color_hex[2:4], 16) / 255.0
            b = int(color_hex[4:6], 16) / 255.0
            color = (r, g, b)
        except Exception:
            color = (0, 0, 0)
            
        if ann.get("type") == "replace":
            text = ann.get("text", "")
            size = ann.get("size", 12)
            # Add redaction annot (deletes original text, draws new text)
            page.add_redact_annot(
                annot_rect, 
                text=text, 
                fontsize=size, 
                text_color=color, 
                fill=(1, 1, 1), # white background
                align=0 # left align
            )
        elif ann.get("type") == "whiteout":
            page.add_redact_annot(annot_rect, fill=(1, 1, 1))
            
    # Apply all redactions
    for page in doc:
        page.apply_redactions()
        
    # Also handle standard text annotations if they want non-replacing text
    for ann in anns:
        if ann.get("type") == "text":
            page_num = ann.get("page", 1) - 1
            if page_num < 0 or page_num >= len(doc):
                continue
            page = doc[page_num]
            x = (ann.get("x", 0) / 100.0) * page.rect.width
            y = (ann.get("y", 0) / 100.0) * page.rect.height
            text = ann.get("text", "")
            size = ann.get("size", 12)
            
            color_hex = ann.get("color", "#000000").lstrip("#")
            try:
                r = int(color_hex[0:2], 16) / 255.0
                g = int(color_hex[2:4], 16) / 255.0
                b = int(color_hex[4:6], 16) / 255.0
                color = (r, g, b)
            except Exception:
                color = (0, 0, 0)
                
            page.insert_text((x, y), text, fontsize=size, color=color)

    output_path = TMP_DIR / f"{uuid.uuid4()}_edited.pdf"
    doc.save(str(output_path), garbage=4, deflate=True) # Optimize output
    doc.close()
    
    return FileResponse(str(output_path), media_type="application/pdf", filename="edited.pdf")

# Additional endpoints (watermark, protect) would follow a similar pattern.

@app.post("/api/word2pdf")
async def word_to_pdf(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".docx"):
        raise HTTPException(status_code=400, detail="Only .docx files are supported.")
        
    path = _save_upload(file)
    
    # Run LibreOffice headless conversion
    cmd = [
        "libreoffice", "--headless", "--convert-to", "pdf",
        str(path), "--outdir", str(TMP_DIR)
    ]
    
    try:
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    except subprocess.CalledProcessError:
        path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="Failed to convert Word document to PDF.")
        
    pdf_path = path.with_suffix('.pdf')
    
    # Cleanup original docx
    path.unlink(missing_ok=True)
    
    if not pdf_path.exists():
        raise HTTPException(status_code=500, detail="PDF generation failed.")
        
    return FileResponse(str(pdf_path), media_type="application/pdf", filename="converted.pdf")

# Simple health check
@app.get("/api/health")
async def health_check():
    return {"status": "ok"}
