
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Cropper from "react-easy-crop";
import {
  Camera,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { validateAvatarFile } from "@/lib/validations/profile";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";

// Maximum cropped image size: 2 MB
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

// Convert selected crop area into an actual image file.
async function getCroppedImage(imageSrc, pixelCrop) {
  const image = new Image();
  image.src = imageSrc;

  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
  });

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not process the image.");
  }

  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Could not generate cropped image."));
      },
      "image/jpeg",
      0.92
    );
  });

  return new File([blob], "avatar.jpg", {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
}

export default function AvatarUploader({
  userId,
  fullName,
  initialAvatarUrl,
}) {
  const router = useRouter();
  const toast = useToast();
  const inputRef = useRef(null);

  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl || "");

  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);

  // Crop modal states
  const [imageSrc, setImageSrc] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

  function closeCropModal() {
    if (uploading) return;

    if (imageSrc) {
      URL.revokeObjectURL(imageSrc);
    }

    setImageSrc(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  // STEP 1: Select image and open crop modal.
  function handleFileChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const fileError = validateAvatarFile(file);

    if (fileError) {
      toast.error("Invalid image", fileError);
      event.target.value = "";
      return;
    }

    const previewUrl = URL.createObjectURL(file);

    setImageSrc(previewUrl);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
  }

  // STEP 2: Upload only after the user confirms the crop.
  async function handleSaveCrop() {
    if (!imageSrc || !croppedAreaPixels || !userId) return;

    setUploading(true);

    try {
      // Generate final cropped image.
      const croppedFile = await getCroppedImage(
        imageSrc,
        croppedAreaPixels
      );

      // Validate the final cropped file.
      if (croppedFile.size > MAX_AVATAR_SIZE) {
        throw new Error("Cropped image must be smaller than 2 MB.");
      }

      const fileError = validateAvatarFile(croppedFile);

      if (fileError) {
        throw new Error(fileError);
      }

      const supabase = createClient();

      // Verify authenticated user.
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user || user.id !== userId) {
        throw new Error("You must be logged in to update your avatar.");
      }

      // Always upload the final cropped JPEG.
      const storagePath = `${userId}/avatar.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(storagePath, croppedFile, {
          cacheControl: "3600",
          upsert: true,
          contentType: "image/jpeg",
        });

      if (uploadError) throw uploadError;

      // Get public URL.
      const {
        data: { publicUrl },
      } = supabase.storage
        .from("avatars")
        .getPublicUrl(storagePath);

      const updatedUrl = `${publicUrl}?t=${Date.now()}`;

      // Update profile record.
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ avatar_url: updatedUrl })
        .eq("id", userId);

      if (profileError) throw profileError;

      // Update local UI.
      setAvatarUrl(updatedUrl);

      toast.success(
        "Avatar updated",
        "Your profile photo has been saved."
      );

      closeCropModal();
      router.refresh();
    } catch (err) {
      console.error("Avatar upload error:", err);

      toast.error(
        "Upload failed",
        err.message || "Could not upload avatar."
      );
    } finally {
      setUploading(false);
    }
  }

  // STEP 3: Remove avatar.
  async function handleRemove() {
    if (!avatarUrl || removing || uploading) return;

    setRemoving(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user || user.id !== userId) {
        throw new Error("You must be logged in to remove your avatar.");
      }

      const { error: storageError } = await supabase.storage
        .from("avatars")
        .remove([
          `${userId}/avatar.jpg`,
          `${userId}/avatar.png`,
          `${userId}/avatar.webp`,
        ]);

      if (storageError) throw storageError;

      const { error: profileError } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("id", userId);

      if (profileError) throw profileError;

      setAvatarUrl("");

      toast.success(
        "Avatar removed",
        "Your profile photo was cleared."
      );

      router.refresh();
    } catch (err) {
      console.error("Avatar removal error:", err);

      toast.error(
        "Remove failed",
        err.message || "Could not remove avatar."
      );
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      {/* Main Avatar Uploader */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar
            src={avatarUrl}
            name={fullName}
            size="lg"
            className="h-16 w-16 text-lg"
          />

          <div>
            <h3 className="text-sm font-semibold text-[#191B23]">
              Profile Photo
            </h3>

            <p className="mt-0.5 text-xs text-[#717784]">
              JPG, PNG, or WebP up to 2 MB.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload profile photo"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={uploading}
            disabled={removing || uploading}
            onClick={() => inputRef.current?.click()}
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>{avatarUrl ? "Change Photo" : "Upload Photo"}</span>
          </Button>

          {avatarUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              loading={removing}
              disabled={uploading || removing}
              onClick={handleRemove}
            >
              <Trash2
                className="h-4 w-4 text-[#DC2626]"
                aria-hidden="true"
              />
              <span className="text-[#DC2626]">Remove</span>
            </Button>
          )}
        </div>
      </div>

      {/* Image Crop Modal */}
      {imageSrc && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeCropModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="crop-title"
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E8E9EF] px-5 py-4">
              <div>
                <h2
                  id="crop-title"
                  className="text-base font-bold text-[#191B23]"
                >
                  Adjust Profile Photo
                </h2>

                <p className="mt-0.5 text-xs text-[#717784]">
                  Move and zoom to get the perfect crop.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCropModal}
                disabled={uploading}
                className="rounded-lg p-2 text-[#717784] transition hover:bg-[#F3F4F6] hover:text-[#191B23] disabled:opacity-50"
                aria-label="Close crop modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Crop Area */}
            <div className="p-5">
              <div className="relative h-[300px] w-full overflow-hidden rounded-xl bg-[#191B23]">
                <Cropper
                  image={imageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  restrictPosition={true}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={(_, croppedPixels) =>
                    setCroppedAreaPixels(croppedPixels)
                  }
                />
              </div>

              {/* Zoom Control */}
              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between">
                  <label
                    htmlFor="avatar-zoom"
                    className="text-xs font-semibold text-[#191B23]"
                  >
                    Zoom
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setCrop({ x: 0, y: 0 });
                      setZoom(1);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#7F5AF0] hover:text-[#6B46E5]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <ZoomOut className="h-4 w-4 shrink-0 text-[#717784]" />

                  <input
                    id="avatar-zoom"
                    type="range"
                    min={1}
                    max={3}
                    step={0.1}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[#7F5AF0]"
                  />

                  <ZoomIn className="h-4 w-4 shrink-0 text-[#717784]" />
                </div>

                <p className="mt-2 text-center text-[11px] text-[#717784]">
                  Drag the image to reposition it.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-[#E8E9EF] bg-[#F8F9FC] px-5 py-4">
              <button
                type="button"
                onClick={closeCropModal}
                disabled={uploading}
                className="rounded-lg border border-[#E8E9EF] bg-white px-4 py-2 text-sm font-medium text-[#717784] transition hover:bg-[#F3F4F6] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveCrop}
                disabled={uploading || !croppedAreaPixels}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#7F5AF0] cursor-pointer px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#6B46E5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Uploading...
                  </>
                ) : (
                  "Save Photo"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
