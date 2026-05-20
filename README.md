# PDF Toolkit 📄✨

An advanced, open-source PDF toolkit offering professional document manipulation. Seamlessly merge, split, compress, and organize files. Features true Python-powered inline text replacement, seamless bidirectional Word-to-PDF conversion, and custom watermarking—all within a stunning, privacy-focused, and mobile-friendly React web interface.

## 🌟 Key Features

* **Advanced PDF Editing**: Select text directly on the canvas and use Python-powered Redaction to perfectly erase and replace PDF text without ugly graphical overlays.
* **Format Conversion**: Flawless bidirectional conversion capabilities including **PDF → Word (.docx)**, **Word → PDF**, **Image → PDF**, and **PDF → Images**.
* **Core PDF Tools**: Seamlessly **Merge**, **Split**, **Compress**, and **Rotate** your PDF files.
* **Organize Pages**: Visual drag-and-drop interface to delete or reorder specific pages within a PDF.
* **Custom Watermarking**: Add custom text watermarks to your PDFs with adjustable size, color, opacity, and rotation angles.
* **Privacy-First Processing**: Designed to be completely local-first and self-hosted. Your documents never leave your own server architecture.
* **Responsive Design**: A beautiful, modern interface built with Tailwind CSS that dynamically scales and adapts to look stunning on both desktop monitors and smartphones.

## 🛠️ Technology Stack

**Frontend:**
* React (Vite)
* Tailwind CSS
* `react-pdf` (for rendering PDF canvases)
* `pdf-lib` (for local, browser-side file generation)

**Backend:**
* Python (FastAPI)
* `PyMuPDF` (for Acrobat-precision text redaction and replacement)
* `pdf2docx` (for complex PDF to Word conversion)
* LibreOffice Headless (for Word to PDF conversion)
* `pikepdf` (for merging, splitting, and core processing)

## 🚀 Getting Started

### Prerequisites
* **Node.js** (v18+ recommended)
* **Python 3.10+** (with `pip` or `conda`)
* **LibreOffice** (required for Word → PDF functionality)

### 1. Start the Backend API
The backend handles heavy processing tasks like text redaction, watermarking, and format conversion.

```bash
cd backend
# Create and activate a virtual environment (recommended)
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the FastAPI server
uvicorn app:app --reload --port 8000
```
*Note: The backend will be available at `http://localhost:8000`*

### 2. Start the Frontend Application
The frontend is a lightweight, ultra-fast Vite application.

```bash
cd frontend

# Install dependencies
npm install

# Start the development server
npm run dev
```
*Note: The frontend will be available at `http://localhost:3000` or `http://localhost:5173` depending on your Vite configuration.*

## 💡 How the "Smart Replace" Tool Works
Unlike basic PDF tools that simply draw a white rectangle over text, this application's Smart Replace tool uses **PyMuPDF's Redaction Engine**. When you click a word on the frontend canvas:
1. The exact coordinates and text are sent to the backend.
2. The original vector text and glyphs are mathematically removed from the PDF's internal graphics stream.
3. Your new text is perfectly inserted into the redacted space.
This provides a level of precision typically only found in commercial desktop software like Adobe Acrobat.

## 📄 License
MIT License. Free and open-source for personal and commercial use.
