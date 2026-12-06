import { useState, useRef, useCallback } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";
import { Upload, Music, Loader2, Download, X, ShieldCheck, ChevronDown, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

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
        console.log("Using bundled FFmpeg core...");
        await ffmpeg.load({
          coreURL,
          wasmURL,
        });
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
          <div className="flex items-center justify-between">
            <div className="flex-1" />
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-4 py-1.5 text-sm text-muted-foreground">
              <Music className="h-4 w-4 text-primary" />
              Client-side · No uploads
            </div>
            <div className="flex-1 flex justify-end">
              <Dialog>
                <DialogTrigger asChild>
                  <button className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-1.5 text-xs font-medium hover:bg-primary/20 transition-all cursor-pointer">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Privacy
                  </button>
                </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    Your file stays with you
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2"><span className="text-primary mt-0.5">✓</span> Your file never leaves your device</li>
                    <li className="flex items-start gap-2"><span className="text-primary mt-0.5">✓</span> Conversion runs entirely in your browser using FFmpeg (industry-standard audio engine)</li>
                    <li className="flex items-start gap-2"><span className="text-primary mt-0.5">✓</span> No upload, no server, no cookies, no tracking</li>
                    <li className="flex items-start gap-2"><span className="text-primary mt-0.5">✓</span> When you close the tab, everything is gone</li>
                  </ul>
                  <Collapsible>
                    <CollapsibleTrigger className="flex items-center gap-1 text-sm font-medium text-foreground hover:text-primary transition-colors group">
                      <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
                      Technical details
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pt-2">
                      <ul className="space-y-1.5 text-sm text-muted-foreground pl-5">
                        <li>FFmpeg compiled to WebAssembly, runs in browser sandbox</li>
                        <li>Files processed in RAM-only virtual filesystem</li>
                        <li>MP3 encoding via LAME encoder (VBR ~190 kbps)</li>
                        <li>Zero network requests for audio data</li>
                        <li>All MP3 patents expired 2017 — fully license-free</li>
                      </ul>
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              </DialogContent>
            </Dialog>
            </div>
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
          <div className="space-y-3">
            <audio controls src={outputUrl} className="w-full rounded-lg" />
            <div className="flex gap-3">
              <Button asChild className="flex-1" size="lg">
                <a href={outputUrl} download={outputName}>
                  <Download className="mr-2 h-4 w-4" /> Download MP3
                </a>
              </Button>
              <Button variant="outline" size="lg" onClick={() => window.location.reload()}>
                <RefreshCw className="mr-2 h-4 w-4" /> New file
              </Button>
            </div>
          </div>
        )}

        {file && status !== "loading" && status !== "converting" && status !== "done" && (
          <Button onClick={convert} className="w-full" size="lg">
            <Loader2 className="mr-2 h-4 w-4 animate-spin hidden" />
            Convert to MP3
          </Button>
        )}
        <div className="flex items-center justify-center gap-3 pt-4 text-xs text-muted-foreground/60">
          <a
            href="https://ioana-ognibeni.eu/impressum/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-muted-foreground transition-colors underline-offset-2 hover:underline"
          >
            Impressum
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://ioana-ognibeni.eu/privacy-policy/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-muted-foreground transition-colors underline-offset-2 hover:underline"
          >
            Privacy Policy
          </a>
          <span aria-hidden="true">·</span>
          <Dialog>
            <DialogTrigger asChild>
              <button className="text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors underline-offset-2 hover:underline cursor-pointer">
                Open Source Licenses
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Open Source Software</DialogTitle>
              </DialogHeader>
              <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground leading-relaxed">
                <li>
                  This application uses{" "}
                  <a href="https://ffmpeg.org" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">FFmpeg</a>,
                  a multimedia processing framework. The FFmpeg build bundled here (@ffmpeg/core) is licensed under the GNU General Public License (GPL) v2 or later.
                </li>
                <li>FFmpeg is executed in the browser via WebAssembly using ffmpeg.wasm.</li>
                <li>
                  Source code for FFmpeg is available at:{" "}
                  <a href="https://github.com/FFmpeg/FFmpeg" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">github.com/FFmpeg/FFmpeg</a>
                </li>
                <li>
                  This application also uses{" "}
                  <a href="https://github.com/ffmpegwasm/ffmpeg.wasm" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">ffmpeg.wasm</a>,
                  which is licensed under the MIT License.
                </li>
                <li>
                  MP3 encoding is performed using the{" "}
                  <a href="https://lame.sourceforge.io/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">LAME encoder</a>,
                  which is distributed under the LGPL.
                </li>
                <li>
                  This app itself is free software under the GNU GPL v3 (or later). Source code:{" "}
                  <a href="https://github.com/io-ogni/mp3-magic-maker" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">github.com/io-ogni/mp3-magic-maker</a>
                </li>
                <li>Your audio files are processed entirely within your browser. No audio files are uploaded or transmitted to any server.</li>
              </ul>
            </DialogContent>
          </Dialog>
        </div>
        <p className="pt-3 text-center text-xs text-muted-foreground/50">
          Made by{" "}
          <a href="https://ioana-ognibeni.eu" target="_blank" rel="noopener noreferrer" className="hover:text-muted-foreground underline-offset-2 hover:underline">Ioana Ognibeni</a>
          {" "}with{" "}
          <a href="https://claude.com/claude-code" target="_blank" rel="noopener noreferrer" className="hover:text-muted-foreground underline-offset-2 hover:underline">Claude</a>
          {" "}&amp;{" "}
          <a href="https://lovable.dev" target="_blank" rel="noopener noreferrer" className="hover:text-muted-foreground underline-offset-2 hover:underline">Lovable</a>
        </p>
      </div>
    </div>
  );
}
