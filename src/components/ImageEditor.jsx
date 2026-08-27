import React, { useState, useRef, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { Check, X, Plus, Trash2, Crop, RotateCw, ZoomIn, Image as ImageIcon, Minus, ArrowLeft } from 'lucide-react';
import Button from './Button';

export default function ImageEditor({ imageFile, onComplete, onCancel }) {
  const [images, setImages] = useState([]);
  const [activeId, setActiveId] = useState(null);
  
  // Cropper specific state
  const [isCropping, setIsCropping] = useState(false);
  const [cropTargetId, setCropTargetId] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const [dragType, setDragType] = useState(null); // 'move', 'tl', 'tr', 'bl', 'br'
  const [dragStartPos, setDragStartPos] = useState({ x: 0, y: 0 });
  const [dragStartCrop, setDragStartCrop] = useState({ x: 0, y: 0, width: 100, height: 100 });

  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeGuides, setActiveGuides] = useState([]);

  const containerRef = useRef(null);
  const fileInputRef = useRef(null);
  const cropContainerRef = useRef(null);
  const initialLoadRef = useRef(false);

  // Helper to load file as Image and calculate initial aspect fit frame
  const addImageToList = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        let frameWidth = 160;
        let frameHeight = 160;
        const imgAspect = img.width / img.height;

        if (imgAspect > 1) {
          frameHeight = 160 / imgAspect;
        } else {
          frameWidth = 160 * imgAspect;
        }

        const newImage = {
          id: Date.now() + Math.random().toString(36).substr(2, 9),
          src: e.target.result,
          name: file.name,
          // Frame box position on the A4 page (centered initially)
          x: (images.length * 15) % 45,
          y: (images.length * 15) % 45,
          width: Math.round(frameWidth),
          height: Math.round(frameHeight),
          // Sizing scale and rotation on A4 sheet
          scale: 1.0,
          rotation: 0,
          aspectRatio: imgAspect,
          // Actual Image Cropped Boundary (percentages: 0 to 100)
          crop: { x: 0, y: 0, width: 100, height: 100 },
          isNew: true // Marked as new to prompt cropping first
        };

        setImages(prev => [...prev, newImage]);
        setActiveId(newImage.id);
        
        // Immediately trigger Crop overlay for the newly added image
        setCropTargetId(newImage.id);
        setCrop({ x: 0, y: 0, width: 100, height: 100 });
        setIsCropping(true);
      };
    };
    reader.readAsDataURL(file);
  };

  // Load first image passed from CustomerPortal
  useEffect(() => {
    if (imageFile && !initialLoadRef.current) {
      initialLoadRef.current = true;
      addImageToList(imageFile);
    }
  }, [imageFile]);

  // Handle local file adding
  const handleAddFile = (e) => {
    if (e.target.files && e.target.files[0]) {
      addImageToList(e.target.files[0]);
    }
  };

  const getActiveImage = () => images.find(img => img.id === activeId);

  // Update properties of the active image
  const updateActiveImage = (updatedProps) => {
    setImages(prev =>
      prev.map(img => (img.id === activeId ? { ...img, ...updatedProps } : img))
    );
  };

  // Handle Dragging of Frame on A4
  const handleMouseDown = (e, imgId) => {
    if (isCropping) return;
    e.preventDefault();
    e.stopPropagation();
    setActiveId(imgId);
    setIsDragging(true);

    const targetImg = images.find(img => img.id === imgId);
    if (!targetImg) return;

    setDragStart({ x: e.clientX - targetImg.x, y: e.clientY - targetImg.y });
  };

  // Snapping calculations
  const calculateSnapping = (newX, newY, activeImg, otherImages, W = 280, H = 396) => {
    const threshold = 6;
    let snappedX = newX;
    let snappedY = newY;
    const guides = [];

    const activeW = activeImg.width * activeImg.scale;
    const activeH = activeImg.height * activeImg.scale;

    // 1. Center of canvas snapping (container center is at 0,0)
    if (Math.abs(newX) < threshold) {
      snappedX = 0;
      guides.push({ type: 'v', x: 0 });
    }
    if (Math.abs(newY) < threshold) {
      snappedY = 0;
      guides.push({ type: 'h', y: 0 });
    }

    // 2. Snapping to 3x3 layout lines (Vertical: -W/6 and W/6, Horizontal: -H/6 and H/6)
    const lineV1 = -W / 6;
    const lineV2 = W / 6;
    const lineH1 = -H / 6;
    const lineH2 = H / 6;

    if (Math.abs(newX - lineV1) < threshold) {
      snappedX = lineV1;
      guides.push({ type: 'v', x: lineV1 });
    }
    if (Math.abs(newX - lineV2) < threshold) {
      snappedX = lineV2;
      guides.push({ type: 'v', x: lineV2 });
    }

    if (Math.abs(newY - lineH1) < threshold) {
      snappedY = lineH1;
      guides.push({ type: 'h', y: lineH1 });
    }
    if (Math.abs(newY - lineH2) < threshold) {
      snappedY = lineH2;
      guides.push({ type: 'h', y: lineH2 });
    }

    // 3. Snap to other image edges and centers
    for (const other of otherImages) {
      const otherW = other.width * other.scale;
      const otherH = other.height * other.scale;

      // Vertical Alignments (Snapping X)
      // Center X alignment
      if (Math.abs(newX - other.x) < threshold) {
        snappedX = other.x;
        guides.push({ type: 'v', x: other.x });
      }
      
      const activeLeft = newX - activeW / 2;
      const otherLeft = other.x - otherW / 2;
      const otherRight = other.x + otherW / 2;

      // Left edge to other left edge
      if (Math.abs(activeLeft - otherLeft) < threshold) {
        snappedX = otherLeft + activeW / 2;
        guides.push({ type: 'v', x: otherLeft });
      }
      // Left edge to other right edge
      if (Math.abs(activeLeft - otherRight) < threshold) {
        snappedX = otherRight + activeW / 2;
        guides.push({ type: 'v', x: otherRight });
      }

      const activeRight = newX + activeW / 2;
      
      // Right edge to other right edge
      if (Math.abs(activeRight - otherRight) < threshold) {
        snappedX = otherRight - activeW / 2;
        guides.push({ type: 'v', x: otherRight });
      }
      // Right edge to other left edge
      if (Math.abs(activeRight - otherLeft) < threshold) {
        snappedX = otherLeft - activeW / 2;
        guides.push({ type: 'v', x: otherLeft });
      }

      // Horizontal Alignments (Snapping Y)
      // Center Y alignment
      if (Math.abs(newY - other.y) < threshold) {
        snappedY = other.y;
        guides.push({ type: 'h', y: other.y });
      }

      const activeTop = newY - activeH / 2;
      const otherTop = other.y - otherH / 2;
      const otherBottom = other.y + otherH / 2;

      // Top edge to other top edge
      if (Math.abs(activeTop - otherTop) < threshold) {
        snappedY = otherTop + activeH / 2;
        guides.push({ type: 'h', y: otherTop });
      }
      // Top edge to other bottom edge
      if (Math.abs(activeTop - otherBottom) < threshold) {
        snappedY = otherBottom + activeH / 2;
        guides.push({ type: 'h', y: otherBottom });
      }

      const activeBottom = newY + activeH / 2;

      // Bottom edge to other bottom edge
      if (Math.abs(activeBottom - otherBottom) < threshold) {
        snappedY = otherBottom - activeH / 2;
        guides.push({ type: 'h', y: otherBottom });
      }
      // Bottom edge to other top edge
      if (Math.abs(activeBottom - otherTop) < threshold) {
        snappedY = otherTop - activeH / 2;
        guides.push({ type: 'h', y: otherTop });
      }
    }

    return { snappedX, snappedY, guides };
  };

  const handleMouseMove = (e) => {
    if (isCropping) return;
    if (!isDragging || !activeId) return;
    e.preventDefault();

    const targetImg = images.find(img => img.id === activeId);
    if (!targetImg) return;

    const rawX = e.clientX - dragStart.x;
    const rawY = e.clientY - dragStart.y;

    const rect = containerRef.current ? containerRef.current.getBoundingClientRect() : { width: 280, height: 396 };
    const W = rect.width;
    const H = rect.height;

    const otherImages = images.filter(img => img.id !== activeId);
    const { snappedX, snappedY, guides } = calculateSnapping(rawX, rawY, targetImg, otherImages, W, H);

    updateActiveImage({
      x: snappedX,
      y: snappedY,
    });
    setActiveGuides(guides);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setActiveGuides([]);
  };

  // Touch handlers for mobile A4 dragging
  const handleTouchStart = (e, imgId) => {
    if (isCropping) return;
    e.stopPropagation();
    setActiveId(imgId);
    setIsDragging(true);

    const targetImg = images.find(img => img.id === imgId);
    if (!targetImg || e.touches.length !== 1) return;

    setDragStart({ x: e.touches[0].clientX - targetImg.x, y: e.touches[0].clientY - targetImg.y });
  };

  const handleTouchMove = (e) => {
    if (isCropping) return;
    if (!isDragging || !activeId || e.touches.length !== 1) return;
    e.preventDefault();

    const targetImg = images.find(img => img.id === activeId);
    if (!targetImg) return;

    const rawX = e.touches[0].clientX - dragStart.x;
    const rawY = e.touches[0].clientY - dragStart.y;

    const rect = containerRef.current ? containerRef.current.getBoundingClientRect() : { width: 280, height: 396 };
    const W = rect.width;
    const H = rect.height;

    const otherImages = images.filter(img => img.id !== activeId);
    const { snappedX, snappedY, guides } = calculateSnapping(rawX, rawY, targetImg, otherImages, W, H);

    updateActiveImage({
      x: snappedX,
      y: snappedY,
    });
    setActiveGuides(guides);
  };

  const handleDeleteActive = () => {
    if (!activeId) return;
    const remaining = images.filter(img => img.id !== activeId);
    setImages(remaining);
    setActiveId(remaining.length > 0 ? remaining[0].id : null);
  };

  // Open Crop Editor Modal for specific image
  const startCropping = () => {
    const active = getActiveImage();
    if (!active) return;
    setCropTargetId(active.id);
    setCrop({ ...active.crop });
    setIsCropping(true);
  };

  const cancelCropping = () => {
    // If the image was newly added and they cancelled the first crop, remove it
    const target = images.find(img => img.id === cropTargetId);
    if (target && target.isNew) {
      setImages(prev => prev.filter(img => img.id !== cropTargetId));
      setActiveId(images.length > 1 ? images.filter(img => img.id !== cropTargetId)[0].id : null);
    }
    setIsCropping(false);
    setCropTargetId(null);
  };

  const applyCrop = () => {
    setImages(prev =>
      prev.map(img => {
        if (img.id === cropTargetId) {
          const target = img;
          const originalAspect = target.aspectRatio;
          const croppedAspect = (originalAspect * crop.width) / crop.height;
          
          const isRotated = target.rotation % 180 !== 0;
          const unrotatedWidth = isRotated ? target.height : target.width;
          const unrotatedHeight = Math.round(unrotatedWidth / croppedAspect);

          const finalWidth = isRotated ? unrotatedHeight : unrotatedWidth;
          const finalHeight = isRotated ? unrotatedWidth : unrotatedHeight;

          return {
            ...img,
            crop: { ...crop },
            width: finalWidth,
            height: finalHeight,
            isNew: false // Cleared isNew flag upon successful crop
          };
        }
        return img;
      })
    );
    setIsCropping(false);
    setCropTargetId(null);
  };

  // Crop Pointer down handlers
  const handleCropPointerDown = (e, type) => {
    e.preventDefault();
    e.stopPropagation();

    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);

    setDragType(type);
    setDragStartPos({ x: clientX, y: clientY });
    setDragStartCrop({ ...crop });
  };

  const handleCropPointerMove = (e) => {
    if (!dragType || !cropContainerRef.current) return;
    e.preventDefault();

    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);

    const rect = cropContainerRef.current.getBoundingClientRect();
    const dx = ((clientX - dragStartPos.x) / rect.width) * 100;
    const dy = ((clientY - dragStartPos.y) / rect.height) * 100;

    let nextCrop = { ...dragStartCrop };

    if (dragType === 'move') {
      nextCrop.x = Math.max(0, Math.min(100 - nextCrop.width, dragStartCrop.x + dx));
      nextCrop.y = Math.max(0, Math.min(100 - nextCrop.height, dragStartCrop.y + dy));
    } else if (dragType === 'br') {
      nextCrop.width = Math.max(10, Math.min(100 - dragStartCrop.x, dragStartCrop.width + dx));
      nextCrop.height = Math.max(10, Math.min(100 - dragStartCrop.y, dragStartCrop.height + dy));
    } else if (dragType === 'bl') {
      const newX = Math.max(0, Math.min(dragStartCrop.x + dragStartCrop.width - 10, dragStartCrop.x + dx));
      nextCrop.width = dragStartCrop.width + (dragStartCrop.x - newX);
      nextCrop.x = newX;
      nextCrop.height = Math.max(10, Math.min(100 - dragStartCrop.y, dragStartCrop.height + dy));
    } else if (dragType === 'tr') {
      nextCrop.width = Math.max(10, Math.min(100 - dragStartCrop.x, dragStartCrop.width + dx));
      const newY = Math.max(0, Math.min(dragStartCrop.y + dragStartCrop.height - 10, dragStartCrop.y + dy));
      nextCrop.height = dragStartCrop.height + (dragStartCrop.y - newY);
      nextCrop.y = newY;
    } else if (dragType === 'tl') {
      const newX = Math.max(0, Math.min(dragStartCrop.x + dragStartCrop.width - 10, dragStartCrop.x + dx));
      nextCrop.width = dragStartCrop.width + (dragStartCrop.x - newX);
      nextCrop.x = newX;
      const newY = Math.max(0, Math.min(dragStartCrop.y + dragStartCrop.height - 10, dragStartCrop.y + dy));
      nextCrop.height = dragStartCrop.height + (dragStartCrop.y - newY);
      nextCrop.y = newY;
    }

    setCrop(nextCrop);
  };

  const handleCropPointerEnd = () => {
    setDragType(null);
  };

  const activeImg = getActiveImage();
  const croppingImg = images.find(img => img.id === cropTargetId);

  // Custom Rotate Handler swapping bounding height/width
  const handleRotate = () => {
    const active = getActiveImage();
    if (!active) return;

    const newRotation = (active.rotation + 90) % 360;
    const newWidth = active.height;
    const newHeight = active.width;

    updateActiveImage({
      rotation: newRotation,
      width: newWidth,
      height: newHeight
    });
  };

  // Generate final PDF with compiled collage
  const generatePDF = async () => {
    if (images.length === 0) return;
    setIsGenerating(true);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1240;
      canvas.height = 1754;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const loadedImages = await Promise.all(
        images.map(imgData => {
          return new Promise((resolve) => {
            const img = new Image();
            img.src = imgData.src;
            img.onload = () => resolve({ id: imgData.id, htmlImg: img, ...imgData });
          });
        })
      );

      const pWidth = containerRef.current ? containerRef.current.getBoundingClientRect().width : 280;
      const scaleMultiplier = canvas.width / pWidth;

      for (const item of loadedImages) {
        ctx.save();

        const fw = item.width * scaleMultiplier * item.scale;
        const fh = item.height * scaleMultiplier * item.scale;
        const cx = canvas.width / 2 + item.x * scaleMultiplier;
        const cy = canvas.height / 2 + item.y * scaleMultiplier;

        ctx.beginPath();
        ctx.rect(cx - fw / 2, cy - fh / 2, fw, fh);
        ctx.clip();

        ctx.translate(cx, cy);
        ctx.rotate((item.rotation * Math.PI) / 180);

        const sx = item.htmlImg.naturalWidth * (item.crop.x / 100);
        const sy = item.htmlImg.naturalHeight * (item.crop.y / 100);
        const sw = item.htmlImg.naturalWidth * (item.crop.width / 100);
        const sh = item.htmlImg.naturalHeight * (item.crop.height / 100);

        const isRotated = item.rotation % 180 !== 0;
        const dw = isRotated ? fh : fw;
        const dh = isRotated ? fw : fh;

        ctx.drawImage(item.htmlImg, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }

      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
      const pdfBlob = pdf.output('blob');

      const file = new File([pdfBlob], `collage_${Date.now()}.pdf`, {
        type: 'application/pdf',
      });

      onComplete(file);
    } catch (error) {
      console.error('Failed to generate PDF:', error);
      alert('Error generating PDF collage. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto px-3 sm:px-0">
      <div className="flex flex-col items-center w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden p-4 sm:p-6 transition-all duration-300">
      
      {isCropping && croppingImg ? (
        /* ================= CROP SUB-EDITOR VIEW ================= */
        <div
          onMouseMove={handleCropPointerMove}
          onMouseUp={handleCropPointerEnd}
          onTouchMove={handleCropPointerMove}
          onTouchEnd={handleCropPointerEnd}
          className="w-full flex flex-col items-center"
        >
          <div className="flex items-center justify-between w-full mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Crop className="w-5 h-5 text-indigo-500" /> Crop Image
              </h2>
            </div>
            <button
              onClick={cancelCropping}
              className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cropping Canvas Area */}
          <div className="relative w-full flex justify-center py-6 bg-slate-950 rounded-2xl mb-5 overflow-hidden">
            <div
              ref={cropContainerRef}
              className="relative max-w-[280px] max-h-[350px] overflow-hidden select-none border border-slate-800 touch-none"
            >
              <img
                src={croppingImg.src}
                alt="Crop preview target"
                className="max-w-full max-h-[350px] object-contain pointer-events-none block"
              />

              {/* Crop Bounding Box Overlay */}
              <div
                className="absolute border-2 border-dashed border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.65)] cursor-move touch-none"
                style={{
                  left: `${crop.x}%`,
                  top: `${crop.y}%`,
                  width: `${crop.width}%`,
                  height: `${crop.height}%`,
                }}
                onMouseDown={(e) => handleCropPointerDown(e, 'move')}
                onTouchStart={(e) => handleCropPointerDown(e, 'move')}
              >
                {/* 4 Corner Drag Handles */}
                <div
                  className="absolute w-4 h-4 bg-white border border-slate-900 rounded-full -top-2 -left-2 cursor-nwse-resize active:scale-125 transition-transform touch-none"
                  onMouseDown={(e) => handleCropPointerDown(e, 'tl')}
                  onTouchStart={(e) => handleCropPointerDown(e, 'tl')}
                />
                <div
                  className="absolute w-4 h-4 bg-white border border-slate-900 rounded-full -top-2 -right-2 cursor-nesw-resize active:scale-125 transition-transform touch-none"
                  onMouseDown={(e) => handleCropPointerDown(e, 'tr')}
                  onTouchStart={(e) => handleCropPointerDown(e, 'tr')}
                />
                <div
                  className="absolute w-4 h-4 bg-white border border-slate-900 rounded-full -bottom-2 -left-2 cursor-nesw-resize active:scale-125 transition-transform touch-none"
                  onMouseDown={(e) => handleCropPointerDown(e, 'bl')}
                  onTouchStart={(e) => handleCropPointerDown(e, 'bl')}
                />
                <div
                  className="absolute w-4 h-4 bg-white border border-slate-900 rounded-full -bottom-2 -right-2 cursor-nwse-resize active:scale-125 transition-transform touch-none"
                  onMouseDown={(e) => handleCropPointerDown(e, 'br')}
                  onTouchStart={(e) => handleCropPointerDown(e, 'br')}
                />
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 w-full">
            <Button
              variant="outline"
              size="md"
              className="flex-1"
              onClick={cancelCropping}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              className="flex-1"
              icon={Check}
              onClick={applyCrop}
            >
              Done
            </Button>
          </div>
        </div>
      ) : (
        /* ================= COLLAGE / A4 LAYOUT VIEW ================= */
        <div
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleMouseUp}
          className="w-full flex flex-col items-center"
        >
          <div className="flex items-center justify-between w-full mb-3">
            <div className="flex items-center gap-1.5">
              <ImageIcon className="w-5 h-5 text-indigo-500" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Place image
              </h2>
            </div>
          </div>

          {/* A4 sheet preview */}
          <div className="relative w-full flex justify-center py-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-850 mb-4 overflow-hidden">
            <div
              ref={containerRef}
              className="relative w-[250px] h-[354px] sm:w-[280px] sm:h-[396px] bg-white shadow-lg border border-slate-350 dark:border-slate-700 overflow-hidden touch-none"
              style={{ aspectRatio: '1/1.414' }}
            >
              <div className="absolute inset-2 border border-dashed border-slate-200/60 pointer-events-none z-10 rounded"></div>

              {/* Permanent 3x3 Grid Guides */}
              <div className="absolute inset-0 pointer-events-none z-0">
                {/* Vertical third lines */}
                <div className="absolute top-0 bottom-0 left-[33.33%] w-px " />
                <div className="absolute top-0 bottom-0 left-[66.67%] w-px " />
                {/* Horizontal third lines */}
                <div className="absolute left-0 right-0 top-[33.33%] h-px " />
                <div className="absolute left-0 right-0 top-[66.67%] h-px " />
              </div>

              {/* Snapping Guide Lines */}
              {activeGuides.map((guide, idx) => (
                <div
                  key={idx}
                  className="absolute pointer-events-none z-30"
                  style={{
                    left: guide.type === 'v' ? `calc(50% + ${guide.x}px)` : '0',
                    top: guide.type === 'h' ? `calc(50% + ${guide.y}px)` : '0',
                    width: guide.type === 'v' ? '1px' : '100%',
                    height: guide.type === 'h' ? '1px' : '100%',
                    borderLeft: guide.type === 'v' ? '1px dashed rgb(99, 102, 241)' : 'none',
                    borderTop: guide.type === 'h' ? '1px dashed rgb(99, 102, 241)' : 'none',
                  }}
                />
              ))}

              {images.map(img => {
                const isActive = img.id === activeId;
                const croppedWidthPercent = img.crop.width;
                const croppedHeightPercent = img.crop.height;
                const isRotated = img.rotation % 180 !== 0;

                const cw = img.width * img.scale;
                const ch = img.height * img.scale;

                const imgW = isRotated ? (100 / croppedWidthPercent) * ch : (100 / croppedWidthPercent) * cw;
                const imgH = isRotated ? (100 / croppedHeightPercent) * cw : (100 / croppedHeightPercent) * ch;

                const cx = img.crop.x + croppedWidthPercent / 2;
                const cy = img.crop.y + croppedHeightPercent / 2;

                const dx = ((50 - cx) / 100) * imgW;
                const dy = ((50 - cy) / 100) * imgH;

                return (
                  <div
                    key={img.id}
                    onMouseDown={(e) => handleMouseDown(e, img.id)}
                    onTouchStart={(e) => handleTouchStart(e, img.id)}
                    className={`absolute cursor-move overflow-hidden select-none transition-shadow touch-none ${
                      isActive
                        ? 'ring-2 ring-indigo-500 shadow-xl z-20'
                        : 'border border-slate-200 hover:border-slate-400 dark:border-slate-800 z-10'
                    }`}
                    style={{
                      left: '50%',
                      top: '50%',
                      width: `${cw}px`,
                      height: `${ch}px`,
                      transform: `translate(-50%, -50%) translate(${img.x}px, ${img.y}px)`,
                    }}
                  >
                    <img
                      src={img.src}
                      alt={img.name}
                      draggable="false"
                      className="absolute pointer-events-none max-w-none"
                      style={{
                        width: `${imgW}px`,
                        height: `${imgH}px`,
                        left: '50%',
                        top: '50%',
                        transformOrigin: `${cx}% ${cy}%`,
                        transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${img.rotation}deg)`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Controls */}
          <div className="w-full space-y-4">
            {activeImg ? (
              <div className="space-y-4">
                {/* Row 1: Proportional Scale (Zoom) */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 flex justify-between">
                    <span>Zoom</span>
                    <span className="font-mono">{Math.round(activeImg.scale * 100)}%</span>
                  </label>
                  
                  {/* Zoom/Scale Slider with Step Buttons */}
                  <div className="flex items-center gap-1.5 mt-1">
                    <Button
                      variant="secondary"
                      className="p-1 shrink-0 w-8 h-8"
                      onClick={() => updateActiveImage({ scale: Math.max(0.3, Math.round((activeImg.scale - 0.05) * 100) / 100) })}
                      title="Decrease size"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </Button>
                    
                    <input
                      type="range"
                      min="0.3"
                      max="2.5"
                      step="0.05"
                      value={activeImg.scale}
                      onChange={(e) => updateActiveImage({ scale: parseFloat(e.target.value) })}
                      className="flex-1 h-1.5 bg-slate-250 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                    
                    <Button
                      variant="secondary"
                      className="p-1 shrink-0 w-8 h-8"
                      onClick={() => updateActiveImage({ scale: Math.min(2.5, Math.round((activeImg.scale + 0.05) * 100) / 100) })}
                      title="Increase size"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Row 2: Crop, Rotate, and Remove controls */}
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    variant="violet-light"
                    className="py-2.5 px-2 flex-col sm:flex-row"
                    onClick={startCropping}
                  >
                    <Crop className="w-4 h-4 shrink-0" />
                    <span>Crop</span>
                  </Button>
                  <Button
                    variant="secondary"
                    className="py-2.5 px-2 flex-col sm:flex-row border border-slate-200 dark:border-slate-700"
                    onClick={handleRotate}
                  >
                    <RotateCw className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>Rotate</span>
                  </Button>
                  <Button
                    variant="rose-light"
                    className="py-2.5 px-2 flex-col sm:flex-row"
                    onClick={handleDeleteActive}
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Remove</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-4 text-xs text-slate-400 dark:text-slate-550 font-medium bg-slate-50 dark:bg-slate-950/40 border border-dashed border-slate-200 dark:border-slate-850 rounded-xl">
                Add or tap an image to select, crop and size.
              </div>
            )}

            {/* Dynamic add control */}
            <div className="flex justify-between items-center pt-2">
              <Button
                variant="dashed"
                onClick={() => fileInputRef.current.click()}
                icon={Plus}
              >
                Add Image
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAddFile}
              />
            </div>

            <div className="h-px bg-slate-100 dark:bg-slate-800 my-2" />

            <div className="flex gap-3">
              <Button
                variant="outline"
                size="lg"
                onClick={onCancel}
                disabled={isGenerating}
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button
                variant="primary"
                size="lg"
                className="flex-1 animate-none"
                loading={isGenerating}
                icon={isGenerating ? null : Check}
                onClick={generatePDF}
                disabled={images.length === 0}
              >
                {isGenerating ? 'Preparing A4 PDF...' : 'Ready For Printing'}
              </Button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
