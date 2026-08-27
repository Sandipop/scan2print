import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, Image as ImageIcon, CheckCircle, AlertCircle } from 'lucide-react';

export default function FileUploader({ onFileSelect, selectedFile }) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const validateAndProcessFile = (file) => {
    setError('');
    if (!file) return;

    const fileType = file.type;
    const fileSizeMB = file.size / (1024 * 1024);

    if (fileSizeMB > 30) {
      setError('File size exceeds the 30MB limit.');
      return;
    }

    if (fileType === 'application/pdf') {
      onFileSelect(file, 'pdf');
    } else if (fileType.startsWith('image/')) {
      onFileSelect(file, 'image');
    } else {
      setError('Unsupported file type. Please upload a PDF or an Image (PNG, JPG).');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      validateAndProcessFile(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current.click();
  };

  const getFileIcon = () => {
    if (!selectedFile) return null;
    return selectedFile.type === 'application/pdf' ? (
      <FileText className="w-10 h-10 text-rose-500" />
    ) : (
      <ImageIcon className="w-10 h-10 text-blue-500" />
    );
  };

  return (
    <div className="w-full max-w-lg mx-auto transition-all duration-300 px-3 sm:px-0">
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={triggerFileInput}
        className={`relative flex flex-col items-center justify-center border-2 border-dashed rounded-3xl p-6 sm:p-8 cursor-pointer transition-all duration-300 ${
          isDragActive
            ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 scale-[1.01]'
            : selectedFile
            ? 'border-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/10'
            : 'border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 bg-white dark:bg-slate-900/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,image/*"
          className="hidden"
          onChange={handleChange}
        />

        {selectedFile ? (
          <div className="flex flex-col items-center text-center animate-fade-in">
            <div className="mb-4 relative">
              {getFileIcon()}
              <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full p-0.5">
                <CheckCircle className="w-4 h-4 fill-emerald-500 stroke-white" />
              </div>
            </div>
            <h3 className="text-md font-semibold text-slate-800 dark:text-slate-100 max-w-[280px] truncate">
              {selectedFile.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
            </p>
            <span className="mt-4 px-3 py-1 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold rounded-full">
              File Loaded
            </span>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-3 hover:underline">
              Click or drag to replace file
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-2xl mb-4 group-hover:scale-110 transition duration-300">
              <UploadCloud className="w-10 h-10 text-slate-400 dark:text-slate-500" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-[260px]">
              Support PDF or images (PNG, JPG). Adjust and fit images to A4 before printing.
            </p>
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mt-4 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1 rounded-full">
              Max 30MB
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 mt-3 p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 text-xs rounded-xl animate-shake">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
