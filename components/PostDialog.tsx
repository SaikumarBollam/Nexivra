"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { Images, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "./ui/textarea";
import ProfilePhoto from "./shared/ProfilePhoto";
import { readFileAsDataUrl } from "@/lib/utils";
import { createPostAction } from "@/lib/serveractions";

const MAX_CLIENT_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function PostDialog({
  setOpen,
  open,
  src,
  fullName,
}: {
  setOpen: (open: boolean) => void;
  open: boolean;
  src: string;
  fullName: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<string>("");
  const [inputText, setInputText] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resetAndClose = () => {
    setInputText("");
    setSelectedFile("");
    if (inputRef.current) inputRef.current.value = "";
    setOpen(false);
  };

  const fileChangeHandler = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      toast.error("Only JPEG, PNG, WebP, and GIF images are supported.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_CLIENT_FILE_BYTES) {
      toast.error("Image must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }

    const dataUrl = await readFileAsDataUrl(file);
    setSelectedFile(dataUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) {
      toast.error("Please write something before posting.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createPostAction(trimmed, selectedFile);
      if (!result.success) {
        toast.error(result.error || "Unable to create post.");
        return;
      }
      toast.success("Post published successfully.");
      resetAndClose();
    } catch {
      toast.error("Something went wrong while publishing your post.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSubmitting) resetAndClose();
      }}
    >
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <ProfilePhoto src={src} />
            <div>
              <p className="text-sm font-bold leading-tight">{fullName}</p>
              <p className="text-xs font-normal text-gray-500">Post to Nexivra feed</p>
            </div>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Textarea
            name="inputText"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            maxLength={3000}
            rows={4}
            className="border border-gray-200 text-sm focus-visible:ring-indigo-500 resize-none"
            placeholder="What would you like to share with your network?"
            disabled={isSubmitting}
          />
          <p className="text-[11px] text-gray-400 text-right">
            {inputText.length} / 3000
          </p>

          {selectedFile && (
            <div className="relative rounded-lg overflow-hidden border border-gray-200">
              <Image
                src={selectedFile}
                alt="Post attachment preview"
                width={460}
                height={300}
                unoptimized
                className="w-full max-h-64 object-contain bg-gray-50"
              />
              <button
                type="button"
                onClick={() => {
                  setSelectedFile("");
                  if (inputRef.current) inputRef.current.value = "";
                }}
                aria-label="Remove attached image"
                className="absolute top-2 right-2 bg-black/70 text-white rounded-full p-1 hover:bg-black"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <DialogFooter className="flex items-center justify-between sm:justify-between gap-2">
            <div>
              <input
                ref={inputRef}
                onChange={fileChangeHandler}
                type="file"
                name="image"
                className="hidden"
                accept="image/jpeg,image/png,image/webp,image/gif"
              />
              <Button
                type="button"
                className="gap-2"
                onClick={() => inputRef.current?.click()}
                variant="ghost"
                disabled={isSubmitting}
              >
                <Images className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-semibold">Add Image</span>
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={resetAndClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !inputText.trim()}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Post
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
