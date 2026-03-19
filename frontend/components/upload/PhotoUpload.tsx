'use client';

import React, { useState, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';

export interface PhotoUploadProps {
  onPhotosSelected: (files: File[]) => void;
  maxPhotos?: number;
  disabled?: boolean;
  className?: string;
}

const PhotoUpload: React.FC<PhotoUploadProps> = ({
  onPhotosSelected,
  maxPhotos = 10,
  disabled = false,
  className,
}) => {
  const [isDragActive, setIsDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFiles = (files: File[]): File[] => {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const maxSize = 10 * 1024 * 1024; // 10MB

    const validFiles = files.filter((file) => {
      if (!validTypes.includes(file.type)) {
        setError(`Invalid file type: ${file.name}. Use JPEG, PNG, or WebP.`);
        return false;
      }
      if (file.size > maxSize) {
        setError(`File too large: ${file.name}. Max size is 10MB.`);
        return false;
      }
      return true;
    });

    return validFiles;
  };

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;

      setError(null);
      const fileArray = Array.from(files);

      // Check if adding these files would exceed the limit
      const remainingSlots = maxPhotos - selectedFiles.length;
      if (fileArray.length > remainingSlots) {
        setError(`Can only add ${remainingSlots} more photo(s). Maximum ${maxPhotos} photos allowed.`);
        return;
      }

      const validFiles = validateFiles(fileArray);

      if (validFiles.length > 0) {
        // Create preview URLs and append to existing previews
        const newPreviews = validFiles.map(file => URL.createObjectURL(file));
        const updatedPreviews = [...previews, ...newPreviews];
        const updatedFiles = [...selectedFiles, ...validFiles];

        setPreviews(updatedPreviews);
        setSelectedFiles(updatedFiles);
        onPhotosSelected(updatedFiles);
      }
    },
    [onPhotosSelected, maxPhotos, selectedFiles, previews]
  );

  // Cleanup preview URLs on unmount
  React.useEffect(() => {
    return () => {
      previews.forEach(url => URL.revokeObjectURL(url));
    };
  }, [previews]);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragActive(false);

      if (disabled) return;

      handleFiles(e.dataTransfer.files);
    },
    [disabled, handleFiles]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    // Reset the input value so the same file can be selected again
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleClick = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  const handleRemove = (index: number) => {
    // Revoke the URL to free memory
    URL.revokeObjectURL(previews[index]);

    // Remove from both arrays
    const updatedPreviews = previews.filter((_, i) => i !== index);
    const updatedFiles = selectedFiles.filter((_, i) => i !== index);

    setPreviews(updatedPreviews);
    setSelectedFiles(updatedFiles);
    onPhotosSelected(updatedFiles);
    setError(null);
  };

  return (
    <div className={cn('w-full', className)}>
      <div
        onClick={handleClick}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={cn(
          'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200',
          isDragActive
            ? 'border-purple-500 bg-purple-50'
            : 'border-gray-300 hover:border-purple-400 hover:bg-purple-50',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/jpg,image/png,image/webp"
          onChange={handleChange}
          className="hidden"
          disabled={disabled}
        />

        <div className="flex flex-col items-center gap-4">
          <div className="text-5xl">📸</div>
          <div>
            <p className="text-lg font-medium text-gray-900">
              {isDragActive ? 'Drop your photos here' : 'Drag & drop your photos'}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              or click to browse
            </p>
          </div>
          <p className="text-xs text-gray-500">
            JPEG, PNG, or WebP • Max {maxPhotos} photos • 10MB each
          </p>
          {selectedFiles.length > 0 && (
            <p className="text-sm font-semibold text-purple-600">
              {selectedFiles.length} photo{selectedFiles.length !== 1 ? 's' : ''} selected
            </p>
          )}
        </div>
      </div>

      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}

      {/* Image Previews */}
      {previews.length > 0 && (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {previews.map((preview, index) => (
            <div key={index} className="relative aspect-square rounded-lg overflow-hidden border-2 border-gray-200 group">
              <img
                src={preview}
                alt={`Preview ${index + 1}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-1 right-1 bg-green-500 text-white text-xs px-2 py-1 rounded">
                ✓
              </div>
              {/* Remove button */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(index);
                }}
                className="absolute top-1 left-1 bg-red-500 hover:bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                title="Remove image"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PhotoUpload;