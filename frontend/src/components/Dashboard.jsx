import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, FileText, Settings, ShieldCheck, Trash2, ArrowUp, ArrowDown, Play, GripVertical, FileDown, FileArchive, ArrowRight, RotateCw, RotateCcw, Type, Eraser, ChevronLeft, ChevronRight, X, ImageIcon, TextCursorInput, Menu } from "lucide-react";
import { Document, Page, pdfjs } from 'react-pdf';
import { PDFDocument, rgb, degrees, StandardFonts, PageSizes } from 'pdf-lib';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// Safely configure the worker using the exact version installed
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function Dashboard({ activeTool, toggleSidebar }) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [downloadFilename, setDownloadFilename] = useState("result.pdf");
  const [stagedFiles, setStagedFiles] = useState([]);
  
  // Drag and drop reordering state
  const [draggedItemIndex, setDraggedItemIndex] = useState(null);
  const [dragOverItemIndex, setDragOverItemIndex] = useState(null);

  // Split PDF state
  const [numPages, setNumPages] = useState(null);
  const [selectedPages, setSelectedPages] = useState([]);

  // Organize Pages state
  const [pageOrder, setPageOrder] = useState([]);

  // Compress PDF state
  const [targetSizeMB, setTargetSizeMB] = useState("");

  // Extract Pages state
  const [extractMode, setExtractMode] = useState('visual'); // 'visual' or 'range'
  const [extractStartRange, setExtractStartRange] = useState('');
  const [extractEndRange, setExtractEndRange] = useState('');

  // Rotate Pages state
  const [rotateMode, setRotateMode] = useState('all'); // 'all' or 'selected'
  const [rotationAngle, setRotationAngle] = useState(90);

  // Watermark state
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkSize, setWatermarkSize] = useState(48);
  const [watermarkColor, setWatermarkColor] = useState('#FF0000');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.5);

  // Edit PDF state
  const [editAnnotations, setEditAnnotations] = useState([]); // [{ id, type, page, x, y, width, height, text, color, size }]
  const [editCurrentPage, setEditCurrentPage] = useState(1);
  const [editMode, setEditMode] = useState('text'); // 'text', 'whiteout', 'image', 'remove', 'edit', 'replace'
  const [editColor, setEditColor] = useState('#000000');
  const [editSize, setEditSize] = useState(16);
  const [editTextInput, setEditTextInput] = useState('');
  const [addedImages, setAddedImages] = useState([]); // [{ id, page, x, y, width, height, dataUrl, name }]
  const [selectedElementId, setSelectedElementId] = useState(null);
  const [isDraggingElement, setIsDraggingElement] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const toolInfo = {
    'Merge PDFs': { title: 'Merge PDFs', desc: 'Combine multiple PDF documents into one seamless file.', api: '/api/merge' },
    'Split PDFs': { title: 'Split PDFs', desc: 'Extract pages from your PDF as a new file.', api: '/api/split' },
    'Organize Pages': { title: 'Organize Pages', desc: 'Reorder the pages of your PDF via drag and drop.', api: '/api/organize' },
    'Compress PDFs': { title: 'Compress PDFs', desc: 'Reduce the file size of your PDF without losing quality.', api: '/api/compress' },
    'Rotate Pages': { title: 'Rotate Pages', desc: 'Rotate individual or all pages in your PDF.', api: '/api/rotate' },
    'Extract Pages': { title: 'Extract Pages', desc: 'Get specific pages from your PDF as a new file.', api: '/api/split' },
    'Edit PDF': { title: 'Edit PDF', desc: 'Whiteout and add new text anywhere on your PDF pages.', api: 'local' },
    'PDF → Word': { title: 'PDF to Word', desc: 'Convert your PDF to an editable Microsoft Word document.', api: '/api/pdf2word' },
    'Image → PDF': { title: 'Image to PDF', desc: 'Convert JPG, PNG, or other images to PDF format.', api: '/api/img2pdf' },
    'PDF → Images': { title: 'PDF to Images', desc: 'Convert your PDF pages into high-quality images.', api: '/api/pdf2img' },
    'Add Watermark': { title: 'Add Text / Watermark', desc: 'Stamp text or annotations over your PDF pages.', api: 'local' },
    'Password Protect': { title: 'Protect PDF', desc: 'Encrypt your PDF with a password.', api: null },
  };

  const currentTool = toolInfo[activeTool] || toolInfo['Merge PDFs'];

  React.useEffect(() => {
    setStagedFiles([]);
    setDownloadUrl(null);
    setNumPages(null);
    setSelectedPages([]);
    setPageOrder([]);
    setTargetSizeMB("");
    setExtractMode('visual');
    setExtractStartRange('');
    setExtractEndRange('');
    setRotateMode('all');
    setRotationAngle(90);
    setEditAnnotations([]);
    setEditCurrentPage(1);
    setEditMode('text');
    setEditTextInput('');
    setAddedImages([]);
    setSelectedElementId(null);
  }, [activeTool]);

  const onDrop = useCallback((acceptedFiles) => {
    if (activeTool === 'Split PDFs' || activeTool === 'Organize Pages' || activeTool === 'Compress PDFs' || activeTool === 'Extract Pages' || activeTool === 'Rotate Pages' || activeTool === 'PDF → Images' || activeTool === 'Add Watermark' || activeTool === 'Edit PDF' || activeTool === 'PDF → Word' || activeTool === 'Word → PDF') {
      setStagedFiles([acceptedFiles[0]]); // Only one file for these tools
    } else {
      setStagedFiles(prev => [...prev, ...acceptedFiles]);
    }
    setDownloadUrl(null); 
    setNumPages(null);
    setSelectedPages([]);
    setPageOrder([]);
  }, [activeTool]);

  const handleDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
    setPageOrder(Array.from({ length: numPages }, (_, i) => i + 1));
  };

  // Manual Reordering
  const moveFile = (index, direction) => {
    const newFiles = [...stagedFiles];
    if (direction === 'up' && index > 0) {
      [newFiles[index - 1], newFiles[index]] = [newFiles[index], newFiles[index - 1]];
    } else if (direction === 'down' && index < newFiles.length - 1) {
      [newFiles[index + 1], newFiles[index]] = [newFiles[index], newFiles[index + 1]];
    }
    setStagedFiles(newFiles);
  };

  const removeFile = (index) => {
    setStagedFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Drag and Drop Reordering Handlers
  const handleDragStart = (e, index) => {
    setDraggedItemIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnter = (e, index) => {
    setDragOverItemIndex(index);
  };

  const handleDragOver = (e) => {
    e.preventDefault(); 
    e.dataTransfer.dropEffect = "move";
  };

  const handleDropList = (e, dropIndex) => {
    e.preventDefault();
    if (draggedItemIndex === null || draggedItemIndex === dropIndex) {
      setDragOverItemIndex(null);
      return;
    }

    const newFiles = [...stagedFiles];
    const draggedFile = newFiles[draggedItemIndex];
    
    newFiles.splice(draggedItemIndex, 1);
    newFiles.splice(dropIndex, 0, draggedFile);
    
    setStagedFiles(newFiles);
    setDraggedItemIndex(null);
    setDragOverItemIndex(null);
  };

  const handleDropPage = (e, dropIndex) => {
    e.preventDefault();
    if (draggedItemIndex === null || draggedItemIndex === dropIndex) {
      setDragOverItemIndex(null);
      return;
    }

    const newOrder = [...pageOrder];
    const draggedPage = newOrder[draggedItemIndex];
    
    newOrder.splice(draggedItemIndex, 1);
    newOrder.splice(dropIndex, 0, draggedPage);
    
    setPageOrder(newOrder);
    setDraggedItemIndex(null);
    setDragOverItemIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedItemIndex(null);
    setDragOverItemIndex(null);
  };

  const togglePageSelection = (pageNumber) => {
    setSelectedPages(prev => {
      if (prev.includes(pageNumber)) {
        return prev.filter(p => p !== pageNumber);
      } else {
        return [...prev, pageNumber].sort((a, b) => a - b);
      }
    });
  };

  const handleProcess = async () => {
    if (!currentTool.api) {
      alert("This tool is not yet implemented on the backend.");
      return;
    }
    
    if (stagedFiles.length === 0) {
      alert("Please add some files first.");
      return;
    }

    setIsProcessing(true);
    setDownloadUrl(null);
    
    try {
      const formData = new FormData();
      if (activeTool === 'Merge PDFs') {
        stagedFiles.forEach(file => formData.append("files", file));
      } else if (activeTool === 'Split PDFs') {
        formData.append("file", stagedFiles[0]);
        formData.append("pages", ""); // Empty string triggers splitting all pages
      } else if (activeTool === 'Organize Pages') {
        formData.append("file", stagedFiles[0]);
        formData.append("pages", pageOrder.join(","));
      } else if (activeTool === 'Compress PDFs') {
        formData.append("file", stagedFiles[0]);
        formData.append("target_size_mb", targetSizeMB || "1"); // Default to 1MB
      } else if (activeTool === 'Extract Pages') {
        formData.append("file", stagedFiles[0]);
        if (extractMode === 'visual') {
          formData.append("pages", selectedPages.length > 0 ? selectedPages.join(",") : "1");
        } else {
          const start = parseInt(extractStartRange) || 1;
          const end = parseInt(extractEndRange) || numPages || 1;
          formData.append("pages", `${start}-${end}`);
        }
      } else if (activeTool === 'Rotate Pages') {
        formData.append("file", stagedFiles[0]);
        formData.append("angle", String(rotationAngle));
        if (rotateMode === 'all') {
          formData.append("pages", "all");
        } else {
          formData.append("pages", selectedPages.length > 0 ? selectedPages.join(",") : "1");
        }
      } else if (activeTool === 'Image → PDF') {
        stagedFiles.forEach(file => formData.append("files", file));
      } else if (activeTool === 'PDF → Images') {
        formData.append("file", stagedFiles[0]);
        if (extractMode === 'visual') {
          formData.append("pages", selectedPages.length > 0 ? selectedPages.join(",") : "all");
        } else {
          const start = parseInt(extractStartRange) || 1;
          const end = parseInt(extractEndRange) || numPages || 1;
          formData.append("pages", `${start}-${end}`);
        }
      } else if (activeTool === 'PDF → Word') {
        formData.append("file", stagedFiles[0]);
      } else if (activeTool === 'Add Watermark') {
        const file = stagedFiles[0];
        const arrayBuffer = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(arrayBuffer);
        
        const pages = pdfDoc.getPages();
        const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        
        // Convert hex to rgb (0-1 range for pdf-lib)
        const hex = watermarkColor.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16) / 255;
        const g = parseInt(hex.substring(2, 4), 16) / 255;
        const b = parseInt(hex.substring(4, 6), 16) / 255;
        
        const targetPages = rotateMode === 'all' 
          ? pages 
          : selectedPages.map(num => pages[num - 1]).filter(Boolean);

        for (const page of targetPages) {
          const { width, height } = page.getSize();
          const text = watermarkText || ' ';
          const size = Number(watermarkSize) || 48;
          // Approximate text width
          const textWidth = font.widthOfTextAtSize(text, size); 
          
          page.drawText(text, {
            x: width / 2 - textWidth / 2,
            y: height / 2 - size / 2,
            size: size,
            font: font,
            color: rgb(r, g, b),
            opacity: Number(watermarkOpacity) || 0.5,
            rotate: degrees(Number(rotationAngle) || 0),
          });
        }
        
        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setDownloadFilename('watermarked.pdf');
        setDownloadUrl(url);
        setIsProcessing(false);
        return; // Early return, don't hit backend!
      } else if (activeTool === 'Word → PDF') {
        const formData = new FormData();
        formData.append('file', stagedFiles[0]);
        const response = await fetch('http://localhost:8000/api/word2pdf', {
          method: 'POST',
          body: formData
        });
        if (!response.ok) throw new Error('Conversion failed');
        const blob = await response.blob();
        setDownloadUrl(URL.createObjectURL(blob));
      } else if (activeTool === 'Edit PDF') {
        const file = stagedFiles[0];
        const arrayBuffer = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(arrayBuffer);
        const pages = pdfDoc.getPages();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

        // Process annotations (text and whiteout)
        for (const ann of editAnnotations) {
          const page = pages[ann.page - 1];
          if (!page) continue;
          const { width, height } = page.getSize();
          
          const pdfX = (ann.x / 100) * width;
          const pdfY = height - ((ann.y / 100) * height);
          
          if (ann.type === 'text') {
             const hex = ann.color.replace('#', '');
             const r = parseInt(hex.substring(0, 2), 16) / 255;
             const g = parseInt(hex.substring(2, 4), 16) / 255;
             const b = parseInt(hex.substring(4, 6), 16) / 255;
             
             page.drawText(ann.text || '', {
               x: pdfX,
               y: pdfY - ann.size,
               size: ann.size,
               font: font,
               color: rgb(r, g, b),
             });
          } else if (ann.type === 'whiteout') {
             const pdfW = (ann.width / 100) * width;
             const pdfH = (ann.height / 100) * height;
             page.drawRectangle({
               x: pdfX,
               y: pdfY - pdfH,
               width: pdfW,
               height: pdfH,
               color: rgb(1, 1, 1), // White
             });
          } else if (ann.type === 'replace') {
             const pdfW = (ann.width / 100) * width;
             const pdfH = (ann.height / 100) * height;
             // 1. Draw whiteout
             page.drawRectangle({
               x: pdfX,
               y: pdfY - pdfH,
               width: pdfW,
               height: pdfH,
               color: rgb(1, 1, 1),
             });
             // 2. Draw new text
             const hex = ann.color.replace('#', '');
             const r = parseInt(hex.substring(0, 2), 16) / 255;
             const g = parseInt(hex.substring(2, 4), 16) / 255;
             const b = parseInt(hex.substring(4, 6), 16) / 255;
             
             page.drawText(ann.text || '', {
               x: pdfX,
               y: pdfY - ann.size,
               size: ann.size,
               font: font,
               color: rgb(r, g, b),
             });
          }
        }

        // Process added images
        for (const img of addedImages) {
          const page = pages[img.page - 1];
          if (!page) continue;
          const { width, height } = page.getSize();
          
          const pdfX = (img.x / 100) * width;
          const pdfY = height - ((img.y / 100) * height);
          const imgWidth = (img.width / 100) * width;
          const imgHeight = (imgWidth * 3) / 4; // Approximate aspect ratio

          try {
            // Fetch the image data
            const imgData = await fetch(img.dataUrl).then(r => r.blob());
            const imgArrayBuffer = await imgData.arrayBuffer();
            
            let embeddedImg;
            const contentType = imgData.type;
            
            if (contentType === 'image/png') {
              embeddedImg = await pdfDoc.embedPng(imgArrayBuffer);
            } else if (contentType === 'image/jpeg' || contentType === 'image/jpg') {
              embeddedImg = await pdfDoc.embedJpg(imgArrayBuffer);
            } else {
              console.warn('Unsupported image format:', contentType);
              continue;
            }

            // Scale to fit within the allocated width while maintaining aspect ratio
            const scale = imgWidth / embeddedImg.width;
            const scaledWidth = imgWidth;
            const scaledHeight = embeddedImg.height * scale;

            page.drawImage(embeddedImg, {
              x: pdfX,
              y: pdfY - scaledHeight,
              width: scaledWidth,
              height: scaledHeight,
            });
          } catch (err) {
            console.error('Error embedding image:', err);
          }
        }
        
        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setDownloadFilename('edited.pdf');
        setDownloadUrl(url);
        setIsProcessing(false);
        return;
      }

      const response = await fetch(currentTool.api, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || "Processing failed");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      
      let filename = "result.pdf";
      const disposition = response.headers.get('Content-Disposition');
      if (disposition && disposition.includes('filename=')) {
        const matches = /filename="?([^"]+)"?/.exec(disposition);
        if (matches && matches[1]) {
          filename = matches[1];
        }
      } else {
        if (activeTool === 'Split PDFs' || activeTool === 'PDF → Images' || activeTool === 'PDF → Word') {
          if (blob.type === 'application/zip') filename = 'converted.zip';
          if (blob.type === 'image/jpeg') filename = 'page.jpg';
          if (blob.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') filename = 'converted.docx';
        }
      }
      
      setDownloadFilename(filename);
      setDownloadUrl(url);
    } catch (error) {
      console.error(error);
      alert(error.message || "Failed to process files");
    } finally {
      setIsProcessing(false);
    }
  };

  const getAcceptType = () => {
    if (activeTool === 'Image → PDF') {
      return { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] };
    }
    if (activeTool === 'Word → PDF') {
      return { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] };
    }
    return { "application/pdf": [".pdf"] };
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: getAcceptType(),
  });

  return (
    <section className="flex-1 bg-background flex flex-col h-screen overflow-hidden relative">
      <header className="h-auto min-h-20 py-4 px-4 lg:px-8 flex items-center justify-between border-b border-border bg-background/80 backdrop-blur-md z-10 flex-shrink-0">
        <div className="flex items-center gap-4">
          <button 
            className="lg:hidden p-2 text-textMuted hover:text-text rounded-lg hover:bg-surface transition-colors"
            onClick={toggleSidebar}
          >
            <Menu size={24} />
          </button>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold text-text">{currentTool.title}</h1>
            <p className="text-xs lg:text-sm text-textMuted mt-1 hidden sm:block">{currentTool.desc}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 lg:gap-4">
          <button className="hidden sm:block px-4 py-2 rounded-lg text-sm font-medium text-textMuted hover:text-text hover:bg-surface transition-colors">
            Documentation
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 lg:p-8 relative">
        <div className="max-w-4xl mx-auto pb-32">
          {downloadUrl ? (
             <div className="flex flex-col items-center justify-center p-8 lg:p-16 rounded-2xl border border-border bg-surface shadow-xl">
               <div className="p-4 rounded-full mb-6 bg-green-500/10 text-green-500">
                 <ShieldCheck size={40} />
               </div>
               <h3 className="text-2xl font-bold text-text mb-2">Processing Complete!</h3>
               <p className="text-textMuted mb-8">Your files have been successfully processed.</p>
               <div className="flex gap-4">
                 <button 
                   onClick={() => { setDownloadUrl(null); setStagedFiles([]); setSelectedPages([]); }}
                   className="px-6 py-3 rounded-lg bg-background border border-border text-sm font-medium text-text hover:border-primary/50 transition-colors"
                 >
                   Process More Files
                 </button>
                 <a 
                   href={downloadUrl} 
                   download={downloadFilename}
                   className="px-6 py-3 rounded-lg bg-primary text-white text-sm font-bold shadow-lg shadow-primary/30 hover:bg-primaryHover transition-all flex items-center gap-2"
                 >
                   <FileText size={18} />
                   Download {downloadFilename.split('.').pop().toUpperCase()}
                 </a>
               </div>
             </div>
          ) : (
            <>
              {/* Dropzone is always visible unless files are staged in single-file tools */}
              {!(stagedFiles.length > 0 && (activeTool === 'Split PDFs' || activeTool === 'Organize Pages' || activeTool === 'Compress PDFs' || activeTool === 'Extract Pages' || activeTool === 'Rotate Pages' || activeTool === 'PDF → Images' || activeTool === 'Add Watermark' || activeTool === 'Edit PDF' || activeTool === 'PDF → Word' || activeTool === 'Word → PDF')) && (
                <div
                  {...getRootProps()}
                  className={`
                    flex flex-col items-center justify-center p-12 rounded-2xl border-2 border-dashed 
                    transition-all duration-300 cursor-pointer group
                    ${isDragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-surface/50"}
                    ${isProcessing ? "opacity-50 pointer-events-none" : ""}
                  `}
                >
                  <input {...getInputProps()} />
                  <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center">
                    <UploadCloud className="w-14 h-14 mb-4 text-primary" />
                    <p className="mb-2 text-xl font-bold text-text">
                      {isDragActive 
                        ? 'Drop files here...' 
                        : activeTool === 'Image → PDF' 
                          ? 'Click or drag images to convert' 
                          : activeTool === 'Word → PDF'
                            ? 'Click or drag a Word (.docx) file'
                            : 'Click or drag PDF files to begin'}
                    </p>
                    <p className="text-sm text-textMuted">
                      {activeTool === 'Image → PDF' 
                        ? 'PNG, JPG, WEBP (max. 50MB)' 
                        : activeTool === 'Word → PDF'
                          ? 'DOCX files only'
                          : 'PDF files only (max. 50MB)'}
                    </p>
                  </div>
                </div>
              )}

              {/* Merge PDFs & Image to PDF List UI */}
              {stagedFiles.length > 0 && (activeTool === 'Merge PDFs' || activeTool === 'Image → PDF') && (
                <div className="mt-8">
                  <h3 className="text-lg font-semibold text-text mb-4 flex items-center justify-between">
                    <span>Files to Process ({stagedFiles.length})</span>
                    <button onClick={() => setStagedFiles([])} className="text-sm text-red-400 hover:text-red-300 font-medium">Clear All</button>
                  </h3>
                  <div className="space-y-3">
                    {stagedFiles.map((file, index) => (
                      <div 
                        key={`${file.name}-${index}`} 
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragEnter={(e) => handleDragEnter(e, index)}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDropList(e, index)}
                        onDragEnd={handleDragEnd}
                        className={`
                          flex items-center justify-between p-4 rounded-xl border transition-all cursor-grab active:cursor-grabbing
                          ${draggedItemIndex === index ? 'opacity-50 scale-95 border-primary bg-primary/5' : 'bg-surface border-border'}
                          ${dragOverItemIndex === index && draggedItemIndex !== index ? 'border-primary shadow-[0_-2px_0_var(--color-primary)]' : ''}
                          hover:border-primary/30 group
                        `}
                      >
                        <div className="flex items-center gap-4 overflow-hidden">
                          <GripVertical size={20} className="text-border group-hover:text-textMuted transition-colors" />
                          <div className="w-12 h-16 overflow-hidden rounded-md border border-border shadow-sm flex items-center justify-center bg-background shrink-0 pointer-events-none">
                            {activeTool === 'Image → PDF' ? (
                              <img src={URL.createObjectURL(file)} alt="preview" className="w-full h-full object-cover" />
                            ) : (
                              <Document file={file} loading={<FileText size={20} className="text-primary opacity-50 animate-pulse" />}>
                                <Page pageNumber={1} width={48} renderTextLayer={false} renderAnnotationLayer={false} className="bg-white" />
                              </Document>
                            )}
                          </div>
                          <div className="truncate pointer-events-none">
                            <p className="text-sm font-medium text-text truncate">{file.name}</p>
                            <p className="text-xs text-textMuted">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 opacity-50 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => moveFile(index, 'up')} disabled={index === 0} className="p-1.5 rounded-md hover:bg-background text-textMuted hover:text-text disabled:opacity-30 cursor-pointer"><ArrowUp size={16} /></button>
                          <button onClick={() => moveFile(index, 'down')} disabled={index === stagedFiles.length - 1} className="p-1.5 rounded-md hover:bg-background text-textMuted hover:text-text disabled:opacity-30 cursor-pointer"><ArrowDown size={16} /></button>
                          <div className="w-px h-4 bg-border mx-1"></div>
                          <button onClick={() => removeFile(index)} className="p-1.5 rounded-md hover:bg-red-500/10 text-textMuted hover:text-red-400 cursor-pointer"><Trash2 size={16} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Split PDFs UI */}
              {stagedFiles.length > 0 && activeTool === 'Split PDFs' && (
                <div className="mt-8 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-text">Split Document</h3>
                    <div className="flex gap-4">
                      <button onClick={() => setStagedFiles([])} className="text-sm text-red-400 hover:text-red-300 font-medium">Choose Different File</button>
                    </div>
                  </div>
                  <p className="text-sm text-textMuted mb-6">
                    This will split your entire document into individual 1-page PDF files and download them as a ZIP archive.
                  </p>
                  
                  <div className="bg-surface border border-border rounded-xl p-8 flex flex-col items-center justify-center">
                    <div className="flex items-center gap-8 opacity-70 mb-8">
                      <div className="w-24 h-32 rounded-md border border-border shadow-sm bg-background flex flex-col items-center justify-center">
                        <FileText size={32} className="text-textMuted mb-2" />
                        <span className="text-xs font-bold text-textMuted">{numPages || '?'} Pages</span>
                      </div>
                      <ArrowRight size={32} className="text-primary" />
                      <div className="relative">
                        <div className="w-24 h-32 rounded-md border border-border shadow-sm bg-background flex flex-col items-center justify-center absolute -top-4 -left-4"></div>
                        <div className="w-24 h-32 rounded-md border border-border shadow-sm bg-background flex flex-col items-center justify-center absolute -top-2 -left-2"></div>
                        <div className="w-24 h-32 rounded-md border border-primary shadow-lg bg-background flex flex-col items-center justify-center relative">
                          <FileArchive size={32} className="text-primary mb-2" />
                          <span className="text-xs font-bold text-primary">ZIP Archive</span>
                        </div>
                      </div>
                    </div>
                    <div className="hidden">
                      <Document 
                        file={stagedFiles[0]} 
                        onLoadSuccess={handleDocumentLoadSuccess}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Organize Pages UI */}
              {stagedFiles.length > 0 && activeTool === 'Organize Pages' && (
                <div className="mt-8 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-semibold text-text">Drag and Drop to Reorder</h3>
                    <div className="flex gap-4">
                      <button onClick={() => setStagedFiles([])} className="text-sm text-red-400 hover:text-red-300 font-medium">Choose Different File</button>
                    </div>
                  </div>
                  <p className="text-sm text-textMuted mb-6">
                    Click and drag the pages to change their order.
                  </p>
                  
                  <div className="bg-surface border border-border rounded-xl p-8">
                    <Document 
                      file={stagedFiles[0]} 
                      onLoadSuccess={handleDocumentLoadSuccess}
                      loading={<div className="flex justify-center p-8"><FileText className="animate-pulse text-primary opacity-50" size={32} /></div>}
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
                        {pageOrder.map((pageNumber, index) => (
                          <div 
                            key={`page-${pageNumber}-${index}`} 
                            draggable
                            onDragStart={(e) => handleDragStart(e, index)}
                            onDragEnter={(e) => handleDragEnter(e, index)}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDropPage(e, index)}
                            onDragEnd={handleDragEnd}
                            className={`
                              relative cursor-grab active:cursor-grabbing transition-all rounded-lg overflow-hidden border-2 group bg-background
                              ${draggedItemIndex === index ? 'opacity-50 scale-95 border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
                              ${dragOverItemIndex === index && draggedItemIndex !== index ? 'border-primary ring-4 ring-primary/20' : ''}
                            `}
                          >
                            <div className="bg-background flex justify-center py-4 pointer-events-none transition-all">
                              <Page 
                                pageNumber={pageNumber} 
                                width={120} 
                                renderTextLayer={false} 
                                renderAnnotationLayer={false}
                                className="bg-white shadow-sm border border-border"
                              />
                            </div>
                            <div className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold bg-primary text-white shadow-md">
                              {index + 1}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Document>
                  </div>
                </div>
              )}

              {/* Compress PDFs UI */}
              {stagedFiles.length > 0 && activeTool === 'Compress PDFs' && (
                <div className="mt-8 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-semibold text-text">Compression Settings</h3>
                    <div className="flex gap-4">
                      <button onClick={() => setStagedFiles([])} className="text-sm text-red-400 hover:text-red-300 font-medium">Choose Different File</button>
                    </div>
                  </div>
                  <p className="text-sm text-textMuted mb-6">
                    Enter the maximum file size you want to target.
                  </p>
                  
                  <div className="bg-surface border border-border rounded-xl p-8 flex flex-col items-center justify-center">
                    <div className="w-24 h-32 overflow-hidden rounded-md border border-border shadow-md flex items-center justify-center bg-background pointer-events-none mb-6">
                      <Document file={stagedFiles[0]} loading={<FileText size={20} className="text-primary opacity-50 animate-pulse" />}>
                        <Page pageNumber={1} width={96} renderTextLayer={false} renderAnnotationLayer={false} className="bg-white" />
                      </Document>
                    </div>
                    <p className="font-semibold text-text mb-1">{stagedFiles[0].name}</p>
                    <p className="text-sm text-textMuted mb-8">Original Size: {(stagedFiles[0].size / 1024 / 1024).toFixed(2)} MB</p>

                    <div className="w-full max-w-sm">
                      <label className="block text-sm font-medium text-text mb-2">Target File Size (MB)</label>
                      <div className="relative">
                        <input 
                          type="number" 
                          min="0.1" 
                          step="0.1" 
                          value={targetSizeMB} 
                          onChange={(e) => setTargetSizeMB(e.target.value)} 
                          placeholder="e.g. 1.5"
                          className="w-full bg-background border border-border rounded-lg px-4 py-3 text-text focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-textMuted font-medium">MB</span>
                      </div>
                      <p className="text-xs text-textMuted mt-2">
                        We will actively downsample the document to fit beneath this threshold. If the PDF cannot be compressed this much, we will return the smallest possible size.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Extract Pages & PDF to Images UI */}
              {stagedFiles.length > 0 && (activeTool === 'Extract Pages' || activeTool === 'PDF → Images') && (
                <div className="mt-8 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-text">Select Pages to Convert</h3>
                    <div className="flex gap-4">
                      <button onClick={() => setStagedFiles([])} className="text-sm text-red-400 hover:text-red-300 font-medium">Choose Different File</button>
                    </div>
                  </div>
                  
                  {/* Mode Toggle */}
                  <div className="flex gap-2 p-1 bg-surface border border-border rounded-lg w-fit mb-6">
                    <button 
                      onClick={() => setExtractMode('visual')}
                      className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${extractMode === 'visual' ? 'bg-background shadow-sm text-text' : 'text-textMuted hover:text-text'}`}
                    >
                      Visual Selection
                    </button>
                    <button 
                      onClick={() => setExtractMode('range')}
                      className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${extractMode === 'range' ? 'bg-background shadow-sm text-text' : 'text-textMuted hover:text-text'}`}
                    >
                      Range Selection
                    </button>
                  </div>

                  <div className="bg-surface border border-border rounded-xl p-8">
                    {extractMode === 'visual' ? (
                      <>
                        <div className="flex justify-between items-center mb-6">
                          <p className="text-sm text-textMuted">Click on the pages you want to extract.</p>
                          <div className="flex gap-3">
                            <button onClick={() => { if(numPages) setSelectedPages(Array.from({ length: numPages }, (_, i) => i + 1)); }} className="text-sm text-primary hover:text-primaryHover font-medium">Select All</button>
                            <button onClick={() => setSelectedPages([])} className="text-sm text-textMuted hover:text-text font-medium">Clear</button>
                          </div>
                        </div>
                        <Document 
                          file={stagedFiles[0]} 
                          onLoadSuccess={handleDocumentLoadSuccess}
                          loading={<div className="flex justify-center p-8"><FileText className="animate-pulse text-primary opacity-50" size={32} /></div>}
                        >
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
                            {pageOrder.map((pageNumber) => (
                              <div 
                                key={pageNumber} 
                                onClick={() => togglePageSelection(pageNumber)}
                                className={`
                                  relative cursor-pointer transition-all rounded-lg overflow-hidden border-2 group bg-background
                                  ${selectedPages.includes(pageNumber) ? 'border-primary ring-4 ring-primary/20 scale-[0.98] shadow-md' : 'border-border hover:border-primary/50 hover:shadow-sm'}
                                `}
                              >
                                <div className="bg-background flex justify-center py-4 pointer-events-none transition-all">
                                  <Page 
                                    pageNumber={pageNumber} 
                                    width={120} 
                                    renderTextLayer={false} 
                                    renderAnnotationLayer={false}
                                    className="bg-white shadow-sm border border-border"
                                  />
                                </div>
                                <div className={`
                                  absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200
                                  ${selectedPages.includes(pageNumber) ? 'bg-primary text-white scale-100 opacity-100' : 'bg-black/50 text-white opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100'}
                                `}>
                                  {pageNumber}
                                </div>
                              </div>
                            ))}
                          </div>
                        </Document>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-12">
                        <FileDown size={48} className="text-primary/50 mb-6" />
                        <h4 className="text-lg font-medium text-text mb-8">Enter the range of pages to extract</h4>
                        
                        <div className="flex items-center gap-6">
                          <div>
                            <label className="block text-sm font-medium text-text mb-2 text-center">Start Page</label>
                            <input 
                              type="number" 
                              min="1" 
                              max={numPages || 999}
                              value={extractStartRange} 
                              onChange={(e) => setExtractStartRange(e.target.value)} 
                              placeholder="1"
                              className="w-32 bg-background border border-border rounded-lg px-4 py-3 text-center text-text focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                            />
                          </div>
                          <span className="text-2xl text-textMuted font-light mt-6">-</span>
                          <div>
                            <label className="block text-sm font-medium text-text mb-2 text-center">End Page</label>
                            <input 
                              type="number" 
                              min="1" 
                              max={numPages || 999}
                              value={extractEndRange} 
                              onChange={(e) => setExtractEndRange(e.target.value)} 
                              placeholder={numPages ? String(numPages) : "5"}
                              className="w-32 bg-background border border-border rounded-lg px-4 py-3 text-center text-text focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                            />
                          </div>
                        </div>
                        <p className="text-sm text-textMuted mt-8">
                          {numPages ? `Your document has ${numPages} pages in total.` : "Loading document details..."}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Rotate Pages UI */}
              {stagedFiles.length > 0 && activeTool === 'Rotate Pages' && (
                <div className="mt-8 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-text">Rotate Pages</h3>
                    <div className="flex gap-4">
                      <button onClick={() => setStagedFiles([])} className="text-sm text-red-400 hover:text-red-300 font-medium">Choose Different File</button>
                    </div>
                  </div>
                  
                  {/* Mode and Angle Selectors */}
                  <div className="flex flex-col sm:flex-row gap-6 mb-6">
                    <div className="flex flex-col gap-2">
                      <span className="text-sm font-medium text-textMuted">Apply to:</span>
                      <div className="flex gap-2 p-1 bg-surface border border-border rounded-lg w-fit">
                        <button 
                          onClick={() => setRotateMode('all')}
                          className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${rotateMode === 'all' ? 'bg-background shadow-sm text-text' : 'text-textMuted hover:text-text'}`}
                        >
                          All Pages
                        </button>
                        <button 
                          onClick={() => setRotateMode('selected')}
                          className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${rotateMode === 'selected' ? 'bg-background shadow-sm text-text' : 'text-textMuted hover:text-text'}`}
                        >
                          Selected Pages
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <span className="text-sm font-medium text-textMuted">Direction:</span>
                      <div className="flex gap-2 p-1 bg-surface border border-border rounded-lg w-fit">
                        <button 
                          onClick={() => setRotationAngle(90)}
                          className={`px-4 py-2 rounded-md flex items-center gap-2 text-sm font-medium transition-all ${rotationAngle === 90 ? 'bg-primary/10 text-primary shadow-sm' : 'text-textMuted hover:text-text'}`}
                        >
                          <RotateCw size={16} /> Right 90°
                        </button>
                        <button 
                          onClick={() => setRotationAngle(270)}
                          className={`px-4 py-2 rounded-md flex items-center gap-2 text-sm font-medium transition-all ${rotationAngle === 270 ? 'bg-primary/10 text-primary shadow-sm' : 'text-textMuted hover:text-text'}`}
                        >
                          <RotateCcw size={16} /> Left 90°
                        </button>
                        <button 
                          onClick={() => setRotationAngle(180)}
                          className={`px-4 py-2 rounded-md flex items-center gap-2 text-sm font-medium transition-all ${rotationAngle === 180 ? 'bg-primary/10 text-primary shadow-sm' : 'text-textMuted hover:text-text'}`}
                        >
                          <ArrowDown size={16} /> Upside Down
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="bg-surface border border-border rounded-xl p-8">
                    {rotateMode === 'selected' && (
                      <div className="flex justify-between items-center mb-6">
                        <p className="text-sm text-textMuted">Click on the pages you want to rotate.</p>
                        <div className="flex gap-3">
                          <button onClick={() => { if(numPages) setSelectedPages(Array.from({ length: numPages }, (_, i) => i + 1)); }} className="text-sm text-primary hover:text-primaryHover font-medium">Select All</button>
                          <button onClick={() => setSelectedPages([])} className="text-sm text-textMuted hover:text-text font-medium">Clear</button>
                        </div>
                      </div>
                    )}
                    
                    {rotateMode === 'all' && (
                      <p className="text-sm text-textMuted mb-6">All pages in the document will be rotated.</p>
                    )}

                    <Document 
                      file={stagedFiles[0]} 
                      onLoadSuccess={handleDocumentLoadSuccess}
                      loading={<div className="flex justify-center p-8"><FileText className="animate-pulse text-primary opacity-50" size={32} /></div>}
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
                        {pageOrder.map((pageNumber) => {
                          const isSelected = rotateMode === 'all' || selectedPages.includes(pageNumber);
                          return (
                            <div 
                              key={pageNumber} 
                              onClick={() => { if (rotateMode === 'selected') togglePageSelection(pageNumber); }}
                              className={`
                                relative transition-all rounded-lg overflow-hidden border-2 group bg-background
                                ${rotateMode === 'selected' ? 'cursor-pointer' : ''}
                                ${isSelected ? 'border-primary shadow-md' : 'border-border hover:border-primary/50 hover:shadow-sm opacity-60'}
                              `}
                            >
                              <div 
                                className="bg-background flex justify-center py-4 pointer-events-none transition-all duration-300"
                                style={{ transform: isSelected ? `rotate(${rotationAngle}deg)` : 'rotate(0deg)' }}
                              >
                                <Page 
                                  pageNumber={pageNumber} 
                                  width={100} 
                                  renderTextLayer={false} 
                                  renderAnnotationLayer={false}
                                  className="bg-white shadow-sm border border-border transition-all"
                                />
                              </div>
                              <div className={`
                                absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200
                                ${isSelected ? 'bg-primary text-white scale-100 opacity-100' : 'bg-black/50 text-white opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100'}
                              `}>
                                {pageNumber}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </Document>
                  </div>
                </div>
              )}

              {/* Add Watermark UI */}
              {stagedFiles.length > 0 && activeTool === 'Add Watermark' && (
                <div className="mt-8 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-text">Add Text / Watermark</h3>
                    <div className="flex gap-4">
                      <button onClick={() => setStagedFiles([])} className="text-sm text-red-400 hover:text-red-300 font-medium">Choose Different File</button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                    {/* Controls */}
                    <div className="flex flex-col gap-6 bg-surface border border-border rounded-xl p-6">
                      <div>
                        <label className="block text-sm font-medium text-text mb-2">Watermark Text</label>
                        <input 
                          type="text" 
                          value={watermarkText} 
                          onChange={(e) => setWatermarkText(e.target.value)} 
                          placeholder="e.g. CONFIDENTIAL"
                          className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-text mb-2">Color</label>
                          <input 
                            type="color" 
                            value={watermarkColor} 
                            onChange={(e) => setWatermarkColor(e.target.value)} 
                            className="w-full h-10 rounded cursor-pointer border border-border"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-text mb-2">Opacity ({watermarkOpacity})</label>
                          <input 
                            type="range" 
                            min="0.1" max="1" step="0.1" 
                            value={watermarkOpacity} 
                            onChange={(e) => setWatermarkOpacity(e.target.value)} 
                            className="w-full accent-primary mt-2"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-text mb-2">Size ({watermarkSize}px)</label>
                          <input 
                            type="range" 
                            min="12" max="120" step="2" 
                            value={watermarkSize} 
                            onChange={(e) => setWatermarkSize(e.target.value)} 
                            className="w-full accent-primary mt-2"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-text mb-2">Rotation ({rotationAngle}°)</label>
                          <input 
                            type="range" 
                            min="0" max="360" step="15" 
                            value={rotationAngle} 
                            onChange={(e) => setRotationAngle(e.target.value)} 
                            className="w-full accent-primary mt-2"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-text mb-2">Apply to Pages</label>
                        <div className="flex gap-2 p-1 bg-background border border-border rounded-lg w-fit">
                          <button 
                            onClick={() => setRotateMode('all')}
                            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${rotateMode === 'all' ? 'bg-surface shadow-sm text-text' : 'text-textMuted hover:text-text'}`}
                          >
                            All
                          </button>
                          <button 
                            onClick={() => setRotateMode('selected')}
                            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${rotateMode === 'selected' ? 'bg-surface shadow-sm text-text' : 'text-textMuted hover:text-text'}`}
                          >
                            Selected
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Preview Context */}
                    <div className="bg-surface border border-border rounded-xl p-6 flex flex-col items-center justify-center overflow-hidden relative">
                       <p className="absolute top-4 left-4 text-xs font-bold text-textMuted uppercase tracking-wider">Live Preview</p>
                       <div className="relative mt-4 border border-border shadow-md bg-white w-[180px] h-[250px] sm:w-[200px] sm:h-[280px] overflow-hidden flex items-center justify-center pointer-events-none">
                          <div className="absolute inset-0 z-0 opacity-20">
                             <div className="w-3/4 h-2 bg-black/50 mt-8 mx-auto rounded"></div>
                             <div className="w-5/6 h-2 bg-black/50 mt-4 mx-auto rounded"></div>
                             <div className="w-full h-2 bg-black/50 mt-4 mx-auto rounded"></div>
                             <div className="w-4/5 h-2 bg-black/50 mt-4 mx-auto rounded"></div>
                          </div>
                          
                          <div 
                            className="absolute z-10 font-bold whitespace-nowrap"
                            style={{
                               color: watermarkColor,
                               opacity: watermarkOpacity,
                               transform: `rotate(${rotationAngle}deg)`,
                               fontSize: `${Number(watermarkSize) * (200 / 600)}px`
                            }}
                          >
                            {watermarkText || ' '}
                          </div>
                       </div>
                    </div>
                  </div>

                  {rotateMode === 'selected' && (
                    <div className="bg-surface border border-border rounded-xl p-4 sm:p-8 mt-8">
                      <div className="flex justify-between items-center mb-6">
                        <p className="text-sm text-textMuted">Click to toggle pages.</p>
                        <div className="flex gap-3">
                          <button onClick={() => { if(numPages) setSelectedPages(Array.from({ length: numPages }, (_, i) => i + 1)); }} className="text-sm text-primary hover:text-primaryHover font-medium">All</button>
                          <button onClick={() => setSelectedPages([])} className="text-sm text-textMuted hover:text-text font-medium">Clear</button>
                        </div>
                      </div>
                      <Document 
                        file={stagedFiles[0]} 
                        onLoadSuccess={handleDocumentLoadSuccess}
                        loading={<div className="flex justify-center p-8"><FileText className="animate-pulse text-primary opacity-50" size={32} /></div>}
                      >
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                          {pageOrder.map((pageNumber) => {
                            const isSelected = selectedPages.includes(pageNumber);
                            return (
                              <div 
                                key={pageNumber} 
                                onClick={() => togglePageSelection(pageNumber)}
                                className={`
                                  relative cursor-pointer transition-all rounded-lg overflow-hidden border-2 group bg-background
                                  ${isSelected ? 'border-primary ring-4 ring-primary/20 scale-[0.98] shadow-md' : 'border-border hover:border-primary/50 hover:shadow-sm'}
                                `}
                              >
                                <div className="bg-background flex justify-center py-2 pointer-events-none transition-all">
                                  <Page 
                                    pageNumber={pageNumber} 
                                    width={80} 
                                    renderTextLayer={false} 
                                    renderAnnotationLayer={false}
                                    className="bg-white shadow-sm border border-border"
                                  />
                                </div>
                                <div className={`
                                  absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition-all duration-200
                                  ${isSelected ? 'bg-primary text-white scale-100 opacity-100' : 'bg-black/50 text-white opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100'}
                                `}>
                                  {pageNumber}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </Document>
                    </div>
                  )}
                </div>
              )}

              {/* Edit PDF UI */}
              {stagedFiles.length > 0 && activeTool === 'Edit PDF' && (
                <div className="mt-8 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-text">Edit PDF</h3>
                    <div className="flex gap-4">
                      <button onClick={() => setStagedFiles([])} className="text-sm text-red-400 hover:text-red-300 font-medium">Choose Different File</button>
                    </div>
                  </div>
                  
                  <div className="flex flex-col lg:flex-row gap-8">
                    {/* Left Column: Tools & Settings */}
                    <div className="w-full lg:w-1/3 flex flex-col gap-6">
                      {/* Edit Tools */}
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => setEditMode('text')} className={`px-4 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium transition-all ${editMode === 'text' ? 'bg-primary/10 text-primary' : 'bg-surface border border-border text-textMuted'}`}><Type size={14} /> Text</button>
                        <button onClick={() => setEditMode('image')} className={`px-4 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium transition-all ${editMode === 'image' ? 'bg-primary/10 text-primary' : 'bg-surface border border-border text-textMuted'}`}><ImageIcon size={14} /> Image</button>
                        <button onClick={() => setEditMode('replace')} className={`px-4 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium transition-all ${editMode === 'replace' ? 'bg-primary/10 text-primary' : 'bg-surface border border-border text-textMuted'}`}><TextCursorInput size={14} /> Replace</button>
                        <button onClick={() => setEditMode('whiteout')} className={`px-4 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium transition-all ${editMode === 'whiteout' ? 'bg-primary/10 text-primary' : 'bg-surface border border-border text-textMuted'}`}><Eraser size={14} /> Whiteout</button>
                      </div>

                      {/* Tool Options */}
                      <div className="space-y-6 sticky top-6">
                    {(editMode === 'text' || editMode === 'whiteout' || editMode === 'edit' || editMode === 'replace') && (
                      <div className="bg-surface border border-border rounded-xl p-5">
                        <h4 className="text-sm font-semibold text-text mb-4">Settings</h4>
                        
                        {(editMode === 'text' || editMode === 'edit' || editMode === 'replace') && (
                          <div className="mb-4">
                            <label className="block text-sm font-medium text-textMuted mb-2">Content</label>
                            <input 
                              type="text" 
                              value={editTextInput} 
                              onChange={(e) => {
                                setEditTextInput(e.target.value);
                                if (selectedElementId && editMode === 'edit') {
                                  setEditAnnotations(prev => prev.map(a => a.id === selectedElementId ? { ...a, text: e.target.value } : a));
                                }
                              }}
                              placeholder="Enter text..."
                              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {(editMode === 'text' || editMode === 'edit' || editMode === 'replace') && (
                            <div>
                              <label className="block text-sm font-medium text-textMuted mb-2">Color</label>
                              <input 
                                type="color" 
                                value={editColor} 
                                onChange={(e) => {
                                  setEditColor(e.target.value);
                                  if (selectedElementId && (editMode === 'edit' || editMode === 'replace')) {
                                    setEditAnnotations(prev => prev.map(a => a.id === selectedElementId ? { ...a, color: e.target.value } : a));
                                  }
                                }}
                                className="w-full h-10 rounded cursor-pointer border border-border"
                              />
                            </div>
                          )}
                          <div>
                            <label className="block text-sm font-medium text-textMuted mb-2">
                              {editMode === 'text' ? `Size (${editSize}px)` : 'Size'}
                            </label>
                            <input 
                              type="range" 
                              min="8" max="72" step="1"
                              value={editSize} 
                              onChange={(e) => {
                                setEditSize(Number(e.target.value));
                                if (selectedElementId && (editMode === 'edit' || editMode === 'replace')) {
                                  setEditAnnotations(prev => prev.map(a => a.id === selectedElementId ? { ...a, size: Number(e.target.value) } : a));
                                }
                              }}
                              className="w-full accent-primary"
                            />
                          </div>
                        </div>

                        <p className="text-xs text-textMuted mt-3">
                          {editMode === 'text' 
                            ? 'Click on the page to place your text.' 
                            : editMode === 'replace' 
                              ? 'Hover and click text on the PDF to replace it.'
                              : 'Click and drag on the page to whiteout an area.'}
                        </p>
                      </div>
                    )}

                    {/* Image Settings */}
                    {editMode === 'image' && (
                      <div className="bg-surface border border-border rounded-xl p-5">
                        <h4 className="text-sm font-semibold text-text mb-4">Image Settings</h4>
                        <div className="mb-4">
                          <label className="block text-sm font-medium text-textMuted mb-2">Max Width (%)</label>
                          <input 
                            type="range" 
                            min="10" max="100" step="5"
                            value={editSize} 
                            onChange={(e) => setEditSize(Number(e.target.value))}
                            className="w-full accent-primary"
                          />
                          <span className="text-xs text-textMuted">{editSize}% of page width</span>
                        </div>
                        <p className="text-xs text-textMuted">
                          Click "Add Image" button to upload and place an image.
                        </p>
                      </div>
                    )}

                    {/* Page Navigator */}
                    <div className="bg-surface border border-border rounded-xl p-5">
                      <h4 className="text-sm font-semibold text-text mb-4">Page Navigation</h4>
                      <div className="flex items-center justify-between">
                        <button 
                          onClick={() => setEditCurrentPage(p => Math.max(1, p - 1))}
                          disabled={editCurrentPage <= 1}
                          className="p-2 rounded-lg bg-background border border-border text-textMuted hover:text-text disabled:opacity-30"
                        >
                          <ChevronLeft size={18} />
                        </button>
                        <span className="text-sm font-medium text-text">
                          Page {editCurrentPage} of {numPages || '?'}
                        </span>
                        <button 
                          onClick={() => setEditCurrentPage(p => Math.min(numPages || p, p + 1))}
                          disabled={editCurrentPage >= (numPages || 1)}
                          className="p-2 rounded-lg bg-background border border-border text-textMuted hover:text-text disabled:opacity-30"
                        >
                          <ChevronRight size={18} />
                        </button>
                      </div>
                    </div>

                  {/* Add Image Button */}
                  {editMode === 'image' && (
                    <div className="mb-6">
                      <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium cursor-pointer hover:bg-primaryHover transition-all">
                        <input 
                          type="file" 
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                setAddedImages(prev => [...prev, {
                                  id: Date.now(),
                                  page: editCurrentPage,
                                  x: 10,
                                  y: 10,
                                  width: editSize,
                                  height: 20,
                                  dataUrl: ev.target?.result,
                                  name: file.name
                                }]);
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                        <ImageIcon size={16} /> Add Image
                      </label>
                    </div>
                  )}

                  {/* Annotations and Images List */}
                  {(editAnnotations.length > 0 || addedImages.length > 0) && (
                    <div className="bg-surface border border-border rounded-xl p-5 mb-6">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-sm font-semibold text-text">Added Elements</h4>
                        <button 
                          onClick={() => { setEditAnnotations([]); setAddedImages([]); setSelectedElementId(null); }}
                          className="text-xs text-red-400 hover:text-red-300 font-medium"
                        >
                          Clear All
                        </button>
                      </div>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {editAnnotations.map((ann, idx) => (
                          <div key={ann.id} className="flex items-center justify-between p-2 bg-background rounded-lg">
                            <div className="flex items-center gap-2">
                              {ann.type === 'text' ? <Type size={14} className="text-textMuted" /> : <Eraser size={14} className="text-textMuted" />}
                              <span className="text-xs text-text">{ann.type === 'text' ? (ann.text || 'Text') : 'Whiteout'} - Page {ann.page}</span>
                            </div>
                            <button 
                              onClick={() => setEditAnnotations(prev => prev.filter(a => a.id !== ann.id))}
                              className="p-1 text-textMuted hover:text-red-400"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                        {addedImages.map((img, idx) => (
                          <div key={img.id} className="flex items-center justify-between p-2 bg-background rounded-lg">
                            <div className="flex items-center gap-2">
                              <ImageIcon size={14} className="text-textMuted" />
                              <span className="text-xs text-text">{img.name || 'Image'} - Page {img.page}</span>
                            </div>
                            <button 
                              onClick={() => setAddedImages(prev => prev.filter(i => i.id !== img.id))}
                              className="p-1 text-textMuted hover:text-red-400"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  </div>
                </div>

                {/* Right Column: PDF Preview with Clickable Area */}
                <div className="w-full lg:w-2/3 bg-surface border border-border rounded-xl p-6">
                    <p className="text-sm text-textMuted mb-4">
                      {editMode === 'text' && 'Click on the page to add text at that position.'}
                      {editMode === 'image' && 'Drag elements to reposition them. Click element to select.'}
                      {editMode === 'whiteout' && 'Click and drag on the page to create a whiteout area.'}
                      {editMode === 'replace' && 'Hover over the text on the PDF and click to replace it!'}
                      {editMode === 'remove' && 'Click on any element (text/image/whiteout) to remove it.'}
                      {editMode === 'edit' && 'Click on a text element to edit its content, color, and size.'}
                    </p>
                    
                    <div className="flex justify-center">
                      <Document 
                        file={stagedFiles[0]} 
                        onLoadSuccess={handleDocumentLoadSuccess}
                        loading={<div className="flex justify-center p-8"><FileText className="animate-pulse text-primary opacity-50" size={32} /></div>}
                      >
                        <div 
                          className={`relative inline-block ${editMode === 'replace' ? 'replace-mode-active' : ''}`} 
                          style={{ width: '400px', height: 'auto' }}
                          onClick={(e) => {
                            if (editMode === 'replace') {
                              if (e.target.tagName.toLowerCase() === 'span' && e.target.closest('.react-pdf__Page__textContent')) {
                                const rect = e.target.getBoundingClientRect();
                                const pageRect = e.currentTarget.getBoundingClientRect();
                                
                                const x = ((rect.left - pageRect.left) / pageRect.width) * 100;
                                const y = ((rect.top - pageRect.top) / pageRect.height) * 100;
                                const width = (rect.width / pageRect.width) * 100;
                                const height = (rect.height / pageRect.height) * 100;
                                
                                const text = e.target.innerText;
                                // Font size in points (A4 height is ~842 points)
                                const estimatedSize = (rect.height / pageRect.height) * 842 * 0.8;
                                
                                const newAnn = {
                                  id: Date.now(),
                                  type: 'replace',
                                  page: editCurrentPage,
                                  x: x - 1, 
                                  y: y - 1,
                                  width: width + 2,
                                  height: height + 2,
                                  text: text,
                                  color: '#000000',
                                  size: Math.round(estimatedSize) || 16
                                };
                                
                                setEditAnnotations(prev => [...prev, newAnn]);
                                setSelectedElementId(newAnn.id);
                                setEditTextInput(text);
                                setEditSize(newAnn.size);
                              }
                            }
                          }}
                        >
                          <Page 
                            pageNumber={editCurrentPage} 
                            width={400}
                            renderTextLayer={editMode === 'replace'} 
                            renderAnnotationLayer={false}
                            className={`bg-white shadow-lg border border-border ${editMode === 'replace' ? 'cursor-text' : ''}`}
                          />
                          
                          {/* Render annotations overlay */}
                          {editAnnotations.filter(a => a.page === editCurrentPage).map(ann => (
                            <div
                              key={ann.id}
                              onClick={() => {
                                if (editMode === 'remove') {
                                  setEditAnnotations(prev => prev.filter(a => a.id !== ann.id));
                                } else if (editMode === 'edit' || editMode === 'replace') {
                                  setSelectedElementId(ann.id);
                                  setEditTextInput(ann.text || '');
                                  setEditColor(ann.color || '#000000');
                                  setEditSize(ann.size || 16);
                                }
                              }}
                              className={`absolute cursor-pointer ${editMode === 'remove' ? 'hover:ring-2 hover:ring-red-500' : ''}`}
                              style={{
                                left: `${ann.x}%`,
                                top: `${ann.y}%`,
                                width: (ann.type === 'whiteout' || ann.type === 'replace') ? `${ann.width}%` : 'auto',
                                height: (ann.type === 'whiteout' || ann.type === 'replace') ? `${ann.height}%` : 'auto',
                                backgroundColor: (ann.type === 'whiteout' || ann.type === 'replace') ? 'white' : 'transparent',
                                border: selectedElementId === ann.id ? '2px solid #3b82f6' : 'none',
                                display: (ann.type === 'text' || ann.type === 'replace') ? 'flex' : 'block',
                                alignItems: 'center',
                                paddingLeft: ann.type === 'replace' ? '2px' : '0'
                              }}
                            >
                              {(ann.type === 'text' || ann.type === 'replace') && (
                                <span 
                                  style={{ 
                                    color: ann.color, 
                                    fontSize: `${ann.size * 0.75}px`,
                                    fontFamily: 'Helvetica',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {ann.text}
                                </span>
                              )}
                            </div>
                          ))}

                          {/* Render images overlay */}
                          {addedImages.filter(i => i.page === editCurrentPage).map(img => (
                            <div
                              key={img.id}
                              onClick={() => {
                                if (editMode === 'remove') {
                                  setAddedImages(prev => prev.filter(i => i.id !== img.id));
                                } else if (editMode === 'image') {
                                  setSelectedElementId(img.id);
                                }
                              }}
                              className={`absolute cursor-move ${editMode === 'remove' ? 'hover:ring-2 hover:ring-red-500' : ''}`}
                              style={{
                                left: `${img.x}%`,
                                top: `${img.y}%`,
                                width: `${img.width}%`,
                              }}
                            >
                              <img 
                                src={img.dataUrl} 
                                alt="PDF annotation"
                                className="w-full h-auto"
                                style={{ border: selectedElementId === img.id ? '2px solid #3b82f6' : 'none' }}
                              />
                            </div>
                          ))}
                        </div>
                      </Document>
                    </div>
                  </div>

                  {/* Drag handler for placing elements */}
                  <div 
                    className="hidden"
                    onClick={(e) => {
                      if (!stagedFiles[0]) return;
                      
                      const rect = e.currentTarget.getBoundingClientRect();
                      const x = ((e.clientX - rect.left) / rect.width) * 100;
                      const y = ((e.clientY - rect.top) / rect.height) * 100;

                      if (editMode === 'text' && editTextInput.trim()) {
                        setEditAnnotations(prev => [...prev, {
                          id: Date.now(),
                          type: 'text',
                          page: editCurrentPage,
                          x: x - 5,
                          y: y - 2,
                          width: 0,
                          height: 0,
                          text: editTextInput,
                          color: editColor,
                          size: editSize
                        }]);
                        setEditTextInput('');
                      } else if (editMode === 'whiteout') {
                        setEditAnnotations(prev => [...prev, {
                          id: Date.now(),
                          type: 'whiteout',
                          page: editCurrentPage,
                          x: x - 5,
                          y: y - 5,
                          width: 10,
                          height: 5,
                          text: '',
                          color: '#ffffff',
                          size: 0
                        }]);
                      }
                    }}
                  />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {!downloadUrl && stagedFiles.length > 0 && (
        <div className="absolute bottom-0 left-0 right-0 p-6 bg-background/90 backdrop-blur-md border-t border-border flex justify-center z-20">
          <button 
            onClick={handleProcess}
            disabled={isProcessing}
            className={`flex items-center gap-2 px-8 py-3.5 rounded-xl font-bold shadow-lg text-white transition-all ${isProcessing ? 'bg-primary/50 cursor-not-allowed' : 'bg-primary hover:bg-primaryHover hover:-translate-y-1 hover:shadow-primary/30'}`}
          >
            {isProcessing ? <>Processing...</> : <><Play size={20} fill="currentColor" /> {activeTool}</>}
          </button>
        </div>
      )}
    </section>
  );
}
