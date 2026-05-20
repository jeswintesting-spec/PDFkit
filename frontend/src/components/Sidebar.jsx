import React, { useState } from 'react';
import { 
  Combine, 
  SplitSquareHorizontal, 
  FileArchive, 
  RotateCw, 
  FileDown, 
  Image as ImageIcon, 
  Stamp, 
  Lock,
  Moon,
  Sun,
  LayoutGrid,
  FileImage,
  Edit3,
  FileText,
  FileType,
  X
} from 'lucide-react';

export default function Sidebar({ darkMode, setDarkMode, activeTool, setActiveTool, isOpen, setIsOpen }) {

  const tools = [
    { name: 'Merge PDFs', route: '/merge', icon: Combine },
    { name: 'Split PDFs', route: '/split', icon: SplitSquareHorizontal },
    { name: 'Compress PDFs', route: '/compress', icon: FileArchive },
    { name: 'Rotate Pages', route: '/rotate', icon: RotateCw },
    { name: 'Extract Pages', route: '/extract', icon: FileDown },
    { name: 'Organize Pages', route: '/organize', icon: LayoutGrid },
    { name: 'Edit PDF', route: '/edit', icon: Edit3 },
    { name: 'PDF → Word', route: '/pdf2word', icon: FileText },
    { name: 'Word → PDF', route: '/word2pdf', icon: FileType },
    { name: 'Image → PDF', route: '/img2pdf', icon: ImageIcon },
    { name: 'PDF → Images', route: '/pdf2img', icon: FileImage },
    { name: 'Add Watermark', route: '/watermark', icon: Stamp },
    { name: 'Password Protect', route: '/protect', icon: Lock },
  ];

  return (
    <aside className={`
      fixed inset-y-0 left-0 z-50 w-72 bg-surface border-r border-border flex flex-col h-screen text-text 
      transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0
      ${isOpen ? 'translate-x-0' : '-translate-x-full'}
    `}>
      {/* Brand Header */}
      <div className="p-6 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
            <span className="font-bold text-white tracking-tighter">PT</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight">PDF Toolkit</h2>
        </div>
        <button 
          className="lg:hidden p-2 text-textMuted hover:text-text rounded-lg hover:bg-background"
          onClick={() => setIsOpen(false)}
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation Tools */}
      <div className="flex-1 overflow-y-auto py-6 px-4">
        <div className="text-xs font-semibold text-textMuted uppercase tracking-wider mb-4 px-2">
          PDF Tools
        </div>
        <nav className="space-y-1">
          {tools.map((t) => {
            const isActive = activeTool === t.name;
            const Icon = t.icon;
            return (
              <button
                key={t.name}
                className={`w-full flex items-center gap-3 py-2.5 px-3 rounded-lg text-sm font-medium transition-all duration-200
                  ${isActive 
                    ? 'bg-primary/10 text-primary hover:bg-primary/20' 
                    : 'text-textMuted hover:bg-border/50 hover:text-text'
                  }
                `}
                onClick={() => {
                  setActiveTool(t.name);
                  if (window.innerWidth < 1024) setIsOpen(false);
                }}
              >
                <Icon size={18} className={isActive ? 'text-primary' : 'opacity-70'} />
                {t.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer / Settings */}
      <div className="p-4 border-t border-border">
        <button
          onClick={() => setDarkMode(!darkMode)}
          className="w-full flex items-center gap-3 py-2.5 px-3 rounded-lg text-sm font-medium text-textMuted hover:bg-border/50 hover:text-text transition-all duration-200"
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          {darkMode ? 'Light Mode' : 'Dark Mode'}
        </button>
      </div>
    </aside>
  );
}
