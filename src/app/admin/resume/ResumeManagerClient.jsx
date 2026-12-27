"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  FiUpload,
  FiFileText,
  FiExternalLink,
  FiTrash2,
  FiCheckCircle,
  FiAlertCircle,
  FiX,
  FiSave,
} from "react-icons/fi";
import { createClient } from "@/utils/supabase/client";
import {
  DEFAULT_RESUME_URL,
  DEFAULT_RESUME_NAME,
  RESUME_BUCKET,
  RESUME_FOLDER,
} from "@/utils/supabase/resume";

function formatBytes(bytes) {
  if (!bytes || typeof bytes !== "number") return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso) {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return null;
  }
}

export default function ResumeManagerClient({ initialResume }) {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef(null);

  const [currentResume, setCurrentResume] = useState(initialResume);
  const [selectedFile, setSelectedFile] = useState(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const clearSelection = () => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    setSelectedFile(null);
    setLocalPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = (e) => {
    setError(null);
    setSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setError("Format file harus PDF (.pdf).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Ukuran file CV maksimal 10MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }

    setSelectedFile(file);
    setLocalPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setError(null);
    setSuccess(null);

    try {
      // List existing files first so we can remove old versions after uploading the new one
      const { data: existingFiles } = await supabase.storage
        .from(RESUME_BUCKET)
        .list(RESUME_FOLDER, { limit: 50 });

      const timestamp = Date.now();
      const newFileName = `Resume_M_Dzakwan_Syafiq_${timestamp}.pdf`;
      const newFilePath = `${RESUME_FOLDER}/${newFileName}`;

      const { error: uploadError } = await supabase.storage
        .from(RESUME_BUCKET)
        .upload(newFilePath, selectedFile, {
          cacheControl: "3600",
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      // Clean up older resume files so only the latest CV remains in storage
      if (existingFiles && existingFiles.length > 0) {
        const oldPaths = existingFiles
          .filter(
            (item) =>
              item?.name &&
              !item.name.startsWith(".") &&
              item.name !== newFileName
          )
          .map((item) => `${RESUME_FOLDER}/${item.name}`);

        if (oldPaths.length > 0) {
          await supabase.storage.from(RESUME_BUCKET).remove(oldPaths);
        }
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from(RESUME_BUCKET).getPublicUrl(newFilePath);

      setCurrentResume({
        url: publicUrl,
        fileName: newFileName,
        updatedAt: new Date().toISOString(),
        size: selectedFile.size,
        isCustom: true,
        path: newFilePath,
      });

      clearSelection();
      setSuccess(
        "CV / Resume berhasil diperbarui! Tautan unduh di halaman utama & footer otomatis memakai file terbaru."
      );
      router.refresh();
    } catch (err) {
      console.error("Resume upload error:", err);
      setError(
        err.message || "Gagal mengunggah CV. Pastikan Anda masih login dan koneksi stabil."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleResetToDefault = async () => {
    if (
      !window.confirm(
        "Hapus CV yang diunggah dari Supabase Storage dan kembalikan ke file CV bawaan di repository?"
      )
    ) {
      return;
    }

    setResetting(true);
    setError(null);
    setSuccess(null);

    try {
      const { data: existingFiles } = await supabase.storage
        .from(RESUME_BUCKET)
        .list(RESUME_FOLDER, { limit: 50 });

      if (existingFiles && existingFiles.length > 0) {
        const pathsToDelete = existingFiles
          .filter((item) => item?.name && !item.name.startsWith("."))
          .map((item) => `${RESUME_FOLDER}/${item.name}`);

        if (pathsToDelete.length > 0) {
          const { error: removeError } = await supabase.storage
            .from(RESUME_BUCKET)
            .remove(pathsToDelete);
          if (removeError) throw removeError;
        }
      }

      setCurrentResume({
        url: DEFAULT_RESUME_URL,
        fileName: DEFAULT_RESUME_NAME,
        updatedAt: null,
        size: null,
        isCustom: false,
        path: null,
      });

      setSuccess("CV dikembalikan ke file bawaan repository.");
      router.refresh();
    } catch (err) {
      console.error("Reset resume error:", err);
      setError(err.message || "Gagal mereset CV.");
    } finally {
      setResetting(false);
    }
  };

  const previewUrl = localPreviewUrl || currentResume.url;

  return (
    <div className="flex flex-col gap-8 max-w-6xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-navy">
            Kelola CV / Resume
          </h1>
          <p className="text-navy/70 text-sm mt-1">
            Unggah file CV PDF terbaru agar tautan di halaman About &amp; Footer
            langsung diperbarui tanpa perlu deploy ulang.
          </p>
        </div>

        <a
          href={currentResume.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-navy text-beige px-5 py-2.5 rounded-xl font-bold hover:bg-navy-light transition-colors shadow-md shadow-navy/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        >
          <FiExternalLink className="w-4 h-4" />
          Buka CV Aktif
        </a>
      </div>

      {/* Status Alerts */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm font-medium"
        >
          <FiAlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-sm font-medium"
        >
          <FiCheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Current Status + Upload Form */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Active Resume Info Card */}
          <div className="bg-white rounded-2xl border border-navy/10 p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-widest text-navy/50">
                Status CV Aktif
              </span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  currentResume.isCustom
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-navy/5 text-navy/70 border border-navy/10"
                }`}
              >
                {currentResume.isCustom ? "Supabase Storage" : "File Bawaan"}
              </span>
            </div>

            <div className="flex items-center gap-4 bg-navy/[0.03] border border-navy/10 rounded-xl p-4">
              <div className="w-12 h-12 rounded-xl bg-navy/10 flex items-center justify-center shrink-0">
                <FiFileText className="w-6 h-6 text-navy" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="font-bold text-navy text-sm truncate"
                  title={currentResume.fileName}
                >
                  {currentResume.fileName}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-navy/60 mt-1">
                  {formatBytes(currentResume.size) && (
                    <span>{formatBytes(currentResume.size)}</span>
                  )}
                  {formatDate(currentResume.updatedAt) ? (
                    <span>Diperbarui {formatDate(currentResume.updatedAt)}</span>
                  ) : (
                    <span>Tersimpan di public/files/</span>
                  )}
                </div>
              </div>
            </div>

            {currentResume.isCustom && (
              <button
                type="button"
                onClick={handleResetToDefault}
                disabled={resetting || uploading}
                className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-100 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <FiTrash2 className="w-4 h-4" />
                {resetting ? "Mereset…" : "Reset ke CV Bawaan"}
              </button>
            )}
          </div>

          {/* Upload New CV Card */}
          <form
            onSubmit={handleUpload}
            className="bg-white rounded-2xl border border-navy/10 p-6 shadow-sm flex flex-col gap-5"
          >
            <div>
              <h2 className="text-lg font-bold text-navy">Unggah CV Baru</h2>
              <p className="text-xs text-navy/60 mt-1">
                File PDF baru akan langsung menggantikan CV sebelumnya di storage.
              </p>
            </div>

            <div className="relative border-2 border-dashed border-navy/20 rounded-xl p-6 flex flex-col items-center justify-center gap-3 hover:bg-navy/[0.02] transition-colors">
              {selectedFile ? (
                <div className="flex flex-col items-center gap-3 w-full">
                  <div className="w-14 h-14 bg-emerald-50 rounded-xl flex items-center justify-center border border-emerald-200">
                    <FiFileText className="w-7 h-7 text-emerald-700" />
                  </div>
                  <div className="text-center w-full px-2">
                    <p className="text-sm font-bold text-navy truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-navy/60 mt-1">
                      {formatBytes(selectedFile.size)} • Siap diunggah
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="mt-1 text-red-600 hover:text-red-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FiX className="w-4 h-4" /> Batalkan Pilihan
                  </button>
                </div>
              ) : (
                <>
                  <div className="w-14 h-14 bg-navy/5 rounded-full flex items-center justify-center">
                    <FiUpload className="w-6 h-6 text-navy/60" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm text-navy font-semibold">
                      Klik atau seret file PDF ke sini
                    </p>
                    <p className="text-xs text-navy/50 mt-1">
                      Khusus PDF (.pdf), maksimal 10MB
                    </p>
                  </div>
                </>
              )}

              <input
                id="resume-pdf-input"
                type="file"
                accept="application/pdf,.pdf"
                aria-label="Pilih file CV PDF"
                onChange={handleFileChange}
                ref={fileInputRef}
                disabled={Boolean(selectedFile) || uploading}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:pointer-events-none"
              />
            </div>

            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="flex items-center justify-center gap-2 w-full bg-navy text-beige px-6 py-3.5 rounded-xl font-bold hover:bg-navy-light transition-colors shadow-lg shadow-navy/10 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
            >
              <FiSave className="w-4 h-4" />
              {uploading ? "Mengunggah CV…" : "Simpan & Terbitkan CV"}
            </button>
          </form>
        </div>

        {/* Right Column: Live PDF Preview */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-navy/10 p-5 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-navy">
              {localPreviewUrl
                ? "Pratinjau File Baru (Belum Disimpan)"
                : "Pratinjau CV Aktif"}
            </h2>
            {localPreviewUrl && (
              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                Draft Lokal
              </span>
            )}
          </div>

          <div className="w-full h-[540px] md:h-[640px] rounded-xl overflow-hidden border border-navy/10 bg-navy/5">
            <iframe
              key={previewUrl}
              src={`${previewUrl}#toolbar=1&navpanes=0`}
              title="Pratinjau CV / Resume"
              className="w-full h-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
