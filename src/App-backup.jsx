
import { useEffect, useRef, useState } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

export default function App() {
  const ffmpegRef = useRef(new FFmpeg());
  const videoRef = useRef(null);

  const [file, setFile] = useState(null);
  const [videoURL, setVideoURL] = useState("");
  const [start, setStart] = useState("0");
  const [duration, setDuration] = useState("15");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [resultURL, setResultURL] = useState("");
  const [message, setMessage] = useState("Pilih video untuk memulai.");

  useEffect(() => {
    const ffmpeg = ffmpegRef.current;
    const updateProgress = ({ progress }) => {
      setProgress(Math.round(progress * 100));
    };
    ffmpeg.on("progress", updateProgress);

    return () => {
      ffmpeg.off("progress", updateProgress);
    };
  }, []);

  
async function loadFFmpeg() {
  if (ready) return;

  setMessage("Menyiapkan mesin pemotong video...");
  const ffmpeg = ffmpegRef.current;

  const baseURL = `${window.location.origin}/ffmpeg`;

  const coreURL = await toBlobURL(
    `${baseURL}/ffmpeg-core.js`,
    "text/javascript"
  );

  const wasmURL = await toBlobURL(
    `${baseURL}/ffmpeg-core.wasm`,
    "application/wasm"
  );

  await ffmpeg.load({
    coreURL,
    wasmURL,
  });

  setReady(true);
}


  function chooseVideo(selectedFile) {
    if (!selectedFile || !selectedFile.type.startsWith("video/")) {
      setMessage("Pilih file video yang valid.");
      return;
    }

    if (videoURL) URL.revokeObjectURL(videoURL);
    if (resultURL) URL.revokeObjectURL(resultURL);

    setFile(selectedFile);
    setVideoURL(URL.createObjectURL(selectedFile));
    setResultURL("");
    setMessage("Video berhasil dimuat. Atur waktu potongan.");
    setStart("0");
    setDuration("15");
  }

  async function cutVideo() {
    if (!file) {
      setMessage("Pilih video terlebih dahulu.");
      return;
    }

    const startTime = Number(start);
    const clipDuration = Number(duration);

    if (
      !Number.isFinite(startTime) ||
      !Number.isFinite(clipDuration) ||
      startTime < 0 ||
      clipDuration <= 0
    ) {
      setMessage("Masukkan waktu yang valid.");
      return;
    }

    if (
      Number.isFinite(videoRef.current?.duration) &&
      startTime + clipDuration > videoRef.current.duration
    ) {
      setMessage("Waktu potongan melebihi durasi video.");
      return;
    }

    setLoading(true);
    setProgress(0);
    setResultURL("");

    try {
      await loadFFmpeg();

      const ffmpeg = ffmpegRef.current;
      setMessage("Sedang memotong video...");

      const inputName = "input_video";
      const outputName = "clipaja_output.mp4";

      await ffmpeg.writeFile(inputName, await fetchFile(file));

      await ffmpeg.exec([
        "-ss",
        String(startTime),
        "-i",
        inputName,
        "-t",
        String(clipDuration),
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        outputName,
      ]);

      const data = await ffmpeg.readFile(outputName);
      const blob = new Blob([data], { type: "video/mp4" });

      setResultURL(URL.createObjectURL(blob));
      setMessage("Berhasil! Video potongan siap diunduh.");

      await ffmpeg.deleteFile(inputName);
      await ffmpeg.deleteFile(outputName);
    } catch (error) {
      console.error(error);
      setMessage("Gagal memproses video. Coba video yang lebih kecil.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app">
      <style>{`
        * { box-sizing: border-box; }
        body {
          margin: 0;
          background: #f6f8ff;
          color: #20243a;
          font-family: Arial, sans-serif;
        }
        .app { max-width: 1000px; margin: auto; padding: 30px 20px 60px; }
        header { display:flex; justify-content:space-between; align-items:center; margin-bottom:55px; }
        .logo { font-size:25px; font-weight:800; color:#635bdf; }
        .tag { background:#ecebff; padding:9px 14px; border-radius:20px; color:#635bdf; font-size:12px; }
        .hero { text-align:center; margin-bottom:35px; }
        h1 { font-size:clamp(32px, 6vw, 48px); margin:0 0 14px; }
        h1 span { color:#7168ec; }
        .hero p { color:#737991; line-height:1.6; }
        .panel { background:white; padding:28px; border-radius:22px; box-shadow:0 10px 40px #30376a0c; }
        .upload { display:block; border:2px dashed #c8c7ef; border-radius:16px; padding:35px 15px; text-align:center; cursor:pointer; background:#fafaff; }
        .upload strong { display:block; font-size:18px; margin-bottom:8px; }
        .upload span { color:#8589a0; font-size:13px; }
        input[type=file] { display:none; }
        video { width:100%; max-height:420px; background:#111; border-radius:14px; margin-top:22px; }
        .controls { display:grid; grid-template-columns:1fr 1fr; gap:15px; margin-top:22px; }
        label { font-size:13px; font-weight:bold; color:#555b75; }
        input[type=number] { display:block; width:100%; margin-top:8px; padding:13px; border:1px solid #dedff0; border-radius:10px; font-size:16px; }
        button, .download { border:0; display:block; text-align:center; width:100%; padding:15px; border-radius:12px; background:#7168ec; color:white; font-weight:bold; font-size:15px; cursor:pointer; text-decoration:none; margin-top:20px; }
        button:disabled { opacity:.55; cursor:not-allowed; }
        .status { margin-top:20px; padding:14px; background:#f1f0ff; border-radius:10px; color:#5d58c9; font-size:14px; }
        .progress { height:8px; background:#eee; border-radius:10px; overflow:hidden; margin-top:12px; }
        .progress div { height:100%; background:#7168ec; transition:width .2s; }
        .note { color:#898da1; font-size:12px; line-height:1.6; margin-top:20px; }
        @media(max-width:600px) { .controls {grid-template-columns:1fr;} header {margin-bottom:35px;} }
      `}</style>

      <header>
        <div className="logo">✦ ClipajA AI</div>
        <div className="tag">VIDEO TOOLKIT</div>
      </header>

      <section className="hero">
        <h1>Video panjang jadi <span>lebih praktis.</span></h1>
        <p>Potong bagian video favoritmu dan siapkan klip untuk media sosial.</p>
      </section>

      <section className="panel">
        <label className="upload">
          <strong>＋ Pilih video dari perangkat</strong>
          <span>MP4, MOV, WebM dan format video browser lainnya</span>
          <input
            type="file"
            accept="video/*"
            onChange={(e) => chooseVideo(e.target.files?.[0])}
          />
        </label>

        {file && (
          <>
            <p><strong>{file.name}</strong></p>
            <video ref={videoRef} src={videoURL} controls />

            <div className="controls">
              <label>
                Waktu mulai (detik)
                <input type="number" min="0" step="0.1" value={start}
                  onChange={(e) => setStart(e.target.value)} />
              </label>
              <label>
                Durasi potongan (detik)
                <input type="number" min="0.1" step="0.1" value={duration}
                  onChange={(e) => setDuration(e.target.value)} />
              </label>
            </div>

            <button onClick={cutVideo} disabled={loading}>
              {loading ? "Sedang memproses..." : "✂ Potong Video"}
            </button>
          </>
        )}

        <div className="status">{message}</div>

        {loading && (
          <div className="progress">
            <div style={{ width: `${progress}%` }} />
          </div>
        )}

        {resultURL && (
          <>
            <h3>Hasil potongan video</h3>
            <video src={resultURL} controls />
            <a className="download" href={resultURL} download="clipaja-video.mp4">
              ↓ Download MP4
            </a>
          </>
        )}

        <p className="note">
          Pemrosesan dilakukan langsung di browser perangkatmu.
          Video tidak perlu diunggah ke server ClipajA AI.
          Untuk percobaan awal, gunakan video pendek berukuran kecil.
        </p>
      </section>
    </main>
  );
}
