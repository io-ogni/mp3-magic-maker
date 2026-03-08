import { useState, useRef, useCallback } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL, fetchFile } from "@ffmpeg/util";
import { Upload, Music, Loader2, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

const MAX_SIZE = 100 * 1024 * 1024; // 100MB

export default function Converter() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "converting" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((f: File) => {
    if (f.size > MAX_SIZE) {
      setErrorMsg("File exceeds 100 MB limit.");
      setStatus("error");
      return;
    }
    const isM4a = f.type === "audio/mp4" || f.type === "audio/x-m4a" || f.name.toLowerCase().endsWith(".m4a");
    if (!isM4a) {
      setErrorMsg("Please upload an M4A file.");
      setStatus("error");
      return;
    }
    setFile(f);
    setStatus("idle");
    setErrorMsg("");
    setOutputUrl(null);
    setProgress(0);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  const convert = async () => {
    if (!file) return;
    try {
      setStatus("loading");
      setProgress(0);

      if (!ffmpegRef.current) {
        const ffmpeg = new FFmpeg();
        ffmpeg.on("log", ({ message }) => {
          console.log("[ffmpeg]", message);
        });
        ffmpeg.on("progress", ({ progress: p }) => {
          console.log("[ffmpeg progress]", p);
          setProgress(Math.round(Math.min(p * 100, 100)));
        });
        console.log("Loading FFmpeg core...");
        const baseURL = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd";
        const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript");
        const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm");
        const workerURL = await toBlobURL(`${baseURL}/ffmpeg-core.worker.js`, "text/javascript");
        console.log("Blob URLs created, loading FFmpeg...");
        await ffmpeg.load({ coreURL, wasmURL, workerURL });
        console.log("FFmpeg loaded successfully");
        ffmpegRef.current = ffmpeg;
      }

      const ffmpeg = ffmpegRef.current;
      setStatus("converting");

      console.log("Writing file to FFmpeg FS...");
      await ffmpeg.writeFile("input.m4a", await fetchFile(file));
      console.log("Starting conversion...");
      await ffmpeg.exec(["-i", "input.m4a", "-acodec", "libmp3lame", "-q:a", "2", "output.mp3"]);
      console.log("Conversion complete, reading output...");
      const data = await ffmpeg.readFile("output.mp3");
      // @ts-ignore - FFmpeg returns Uint8Array which is valid BlobPart
      const blob = new Blob([data], { type: "audio/mpeg" });
      const url = URL.createObjectURL(blob);
      setOutputUrl(url);
      setStatus("done");
    } catch (err) {
      const details = err instanceof Error ? `${err.name}: ${err.message}` : JSON.stringify(err);
      console.error("Conversion error:", err);
      setErrorMsg(`Conversion failed: ${details || "Unknown error"}`);
      setStatus("error");
    }
  };

  const reset = () => {
    setFile(null);
    setStatus("idle");
    setProgress(0);
    setErrorMsg("");
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
  };

  const outputName = file ? file.name.replace(/\.m4a$/i, ".mp3") : "output.mp3";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg space-y-8">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-4 py-1.5 text-sm text-muted-foreground">
            <Music className="h-4 w-4 text-primary" />
            Client-side · No uploads
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground">
            M4A → MP3
          </h1>
          <p className="text-muted-foreground">
            Convert M4A audio to MP3 instantly in your browser. Max 100 MB.
          </p>
        </div>

        <div
          onDrop={onDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => !file && inputRef.current?.click()}
          className={`relative rounded-xl border-2 border-dashed transition-all duration-300 cursor-pointer
            ${file ? "border-primary/40 bg-muted/30" : "border-border hover:border-primary/50 hover:bg-muted/20"}
            p-8`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="audio/mp4,audio/x-m4a,.m4a"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />

          {!file ? (
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <Upload className="h-10 w-10 text-primary/60" />
              <span className="text-sm">Drop an M4A here or click to browse</span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{file.name}</p>
                <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
              <button onClick={(e) => { e.stopPropagation(); reset(); }} className="text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>

        {status === "error" && (
          <p className="text-center text-sm text-destructive">{errorMsg}</p>
        )}

        {(status === "loading" || status === "converting") && (
          <div className="space-y-2">
            <Progress value={status === "loading" ? undefined : progress} className="h-2" />
            <p className="text-center text-xs text-muted-foreground">
              {status === "loading" ? "Loading converter engine…" : `Converting… ${progress}%`}
            </p>
          </div>
        )}

        {status === "done" && outputUrl && (
          <div className="space-y-4">
            <audio controls src={outputUrl} className="w-full rounded-lg" />
            <Button asChild className="w-full" size="lg">
              <a href={outputUrl} download={outputName}>
                <Download className="mr-2 h-4 w-4" /> Download MP3
              </a>
            </Button>
          </div>
        )}

        {file && status !== "loading" && status !== "converting" && status !== "done" && (
          <Button onClick={convert} className="w-full" size="lg">
            <Loader2 className="mr-2 h-4 w-4 animate-spin hidden" />
            Convert to MP3
          </Button>
        )}
      </div>
    </div>
  );
}
