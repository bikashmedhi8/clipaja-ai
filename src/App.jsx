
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
  const [scenes, setScenes] = useState([]);
  const [clips, setClips] = useState([]);
  const [youtubeURL, setYoutubeURL] = useState("");
  const [youtubeVideoId, setYoutubeVideoId] = useState("");
  const [videoLayout, setVideoLayout] = useState("fill");
  // Pengaturan Subtitle
const [subtitleText, setSubtitleText] = useState("Tulis subtitle di sini...");
const [subtitleTemplate, setSubtitleTemplate] = useState("classic");
const [subtitleFontSize, setSubtitleFontSize] = useState(28);
const [subtitleColor, setSubtitleColor] = useState("#FFFFFF");
const [subtitlePosition, setSubtitlePosition] = useState("bottom");
const [subtitleBackground, setSubtitleBackground] = useState("#000000");
const [subtitleBold, setSubtitleBold] = useState(true);
const [subtitleOutline, setSubtitleOutline] = useState(true);
const [isTranscribing, setIsTranscribing] = useState(false);
const [transcriptionSegments, setTranscriptionSegments] = useState([]);
const [transcriptionError, setTranscriptionError] = useState("");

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

  function handleYouTube() {
  const match = youtubeURL.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );

  if (!match) {
    setMessage("Masukkan link YouTube yang valid.");
    return;
  }

  setYoutubeVideoId(match[1]);

  setMessage(
    "Video YouTube siap ditinjau. Untuk memotongnya, unggah file video yang boleh kamu proses."
  );
}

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


async function findScenes() {
  if (!file) {
    setMessage("Pilih video terlebih dahulu.");
    return;
  }

  setLoading(true);
  setProgress(0);
  setScenes([]);

  const ffmpeg = ffmpegRef.current;
  const detected = [];

  const handleLog = ({ message }) => {
    const match = message.match(/pts_time:([0-9.]+)/);

    if (match) {
      const time = Number(match[1]);

      if (Number.isFinite(time)) {
        detected.push(time);
      }
    }
  };

  try {
    await loadFFmpeg();

    setMessage("Sedang menganalisis pergantian adegan...");

    ffmpeg.on("log", handleLog);

    await ffmpeg.writeFile(
      "scene_input.mp4",
      await fetchFile(file)
    );

   await ffmpeg.exec([ 
      "-i", "scene_input.mp4",
      "-vf", "select='gt(scene,0.20)',showinfo",
      "-vsync", "vfr",
      "-f", "null",
      "-"
    ]);

    const uniqueScenes = [...new Set(detected)]
      .sort((a, b) => a - b);

    setScenes(uniqueScenes);
    const recommendations = [];
const videoDuration = videoRef.current?.duration || 0;

const clipLength = 20;
const overlap = 10;
const step = clipLength - overlap;

for (let start = 0; start < videoDuration; start += step) {
  const duration = Math.min(clipLength, videoDuration - start);

  if (duration >= 15) {
    recommendations.push({
      id: recommendations.length + 1,
      start,
      duration
    });
  }
}

setClips(recommendations);

    setMessage(
      uniqueScenes.length > 0
        ? `Ditemukan ${uniqueScenes.length} pergantian adegan.`
        : "Belum ditemukan pergantian adegan yang cukup jelas."
    );

    await ffmpeg.deleteFile("scene_input.mp4");

  } catch (error) {
    console.error(error);
    setMessage("Deteksi adegan gagal. Coba video yang lebih kecil.");
  } finally {
    ffmpeg.off("log", handleLog);
    setLoading(false);
  }
}
 
  async function cutRecommendedClip(clip) {
  if (!file) return;

  setLoading(true);
  setProgress(0);
  setMessage(`Memotong Klip ${clip.id} dari detik ${clip.start} selama ${clip.duration} detik`);
  console.log("KLIP DIPILIH:", clip);  

  try {
    const ffmpeg = ffmpegRef.current;

    await loadFFmpeg();

    await ffmpeg.writeFile(
      "recommended_input.mp4",
      await fetchFile(file)
    );

    
const videoFilters =
  videoLayout === "blur"
    ? [
        "-filter_complex",
        "[0:v]split=2[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:10[bg2];[fg]scale=1080:1920:force_original_aspect_ratio=decrease[fg2];[bg2][fg2]overlay=(W-w)/2:(H-h)/2[v]",
        "-map", "[v]",
        "-map", "0:a?",
      ]
    : videoLayout === "split"
    ? [
        "-filter_complex",
        "[0:v]split=2[top][bottom];[top]scale=1080:960:force_original_aspect_ratio=increase,crop=1080:960[top2];[bottom]scale=1080:960:force_original_aspect_ratio=increase,crop=1080:960[bottom2];[top2][bottom2]vstack=inputs=2[v]",
        "-map", "[v]",
        "-map", "0:a?",
      ]
   : [
    "-vf",
    "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
  ];

    await ffmpeg.exec([
  "-i", "recommended_input.mp4",
  "-ss", String(clip.start),
  "-t", String(clip.duration),
  ...videoFilters,
      "-c:v", "libx264",
      "-c:a", "aac",
      "-preset", "ultrafast",
      "recommended_output.mp4"
    ]);

    const data = await ffmpeg.readFile("recommended_output.mp4");

    const url = URL.createObjectURL(
      new Blob([data.buffer], { type: "video/mp4" })
    );

    setResultURL(url);
    setMessage(`Klip ${clip.id} berhasil dipotong!`);

    await ffmpeg.deleteFile("recommended_input.mp4");
    await ffmpeg.deleteFile("recommended_output.mp4");

  } catch (error) {
    console.error(error);
    setMessage("Gagal memotong klip. Coba lagi.");
  } finally {
    setLoading(false);
  }
}
async function cutRecommendedClip(clip) {
  if (!file) return;

  setLoading(true);
  setProgress(0);
  setMessage(`Sedang memotong Klip ${clip.id}...`);

  const ffmpeg = ffmpegRef.current;

  try {
    await loadFFmpeg();

    await ffmpeg.writeFile(
      "recommended_input.mp4",
      await fetchFile(file)
    );

    await ffmpeg.exec([
  "-i", "recommended_input.mp4",
  "-ss", String(clip.start),
  "-t", String(clip.duration),
  "-c:v", "libx264",
  "-c:a", "aac",
  "-preset", "ultrafast",
  "recommended_output.mp4"
]);

    const data = await ffmpeg.readFile("recommended_output.mp4");

    const url = URL.createObjectURL(
      new Blob([data], { type: "video/mp4" })
    );

    setResultURL(url);
    setMessage(`Klip ${clip.id} berhasil dipotong!`);

    await ffmpeg.deleteFile("recommended_input.mp4");
    await ffmpeg.deleteFile("recommended_output.mp4");

  } catch (error) {
    console.error(error);
    setMessage("Gagal memotong klip. Coba lagi.");
  } finally {
    setLoading(false);
  }
}

async function cutVideo() {
    if (!file) {
      setMessage("Pilih video terlebih dahulu.");
      return;
    }

    const startTime = Number(start);
    const endTime = Number(start) + Number(duration);
    const clipDuration = endTime - startTime;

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
      const manualVideoFilters =
  videoLayout === "blur"
    ? [
        "-filter_complex",
        "[0:v]split=2[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:10[bg2];[fg]scale=1080:1920:force_original_aspect_ratio=decrease[fg2];[bg2][fg2]overlay=(W-w)/2:(H-h)/2[v]",
        "-map", "[v]",
        "-map", "0:a?",
      ]
    : videoLayout === "split"
    ? [
        "-filter_complex",
        "[0:v]split=2[top][bottom];[top]scale=1080:960:force_original_aspect_ratio=increase,crop=1080:960[top2];[bottom]scale=1080:960:force_original_aspect_ratio=increase,crop=1080:960[bottom2];[top2][bottom2]vstack=inputs=2[v]",
        "-map", "[v]",
        "-map", "0:a?",
      ]
   : [
    "-vf",
    "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
  ];

      await ffmpeg.exec([
  "-ss",
  String(startTime),
  "-i",
  inputName,
  "-t",
  String(clipDuration),
  ...manualVideoFilters,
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
  async function transcribeVideo() {
  if (!file) {
    setTranscriptionError("Pilih video terlebih dahulu.");
    return;
  }

  setIsTranscribing(true);
  setTranscriptionError("");
  setMessage("Menyiapkan audio untuk subtitle...");

  try {
    await loadFFmpeg();

    const ffmpeg = ffmpegRef.current;
    const inputName = "subtitle_input.mp4";
    const audioName = "subtitle_audio.mp3";

    await ffmpeg.writeFile(inputName, await fetchFile(file));

    await ffmpeg.exec([
      "-i", inputName,
      "-vn",
      "-ac", "1",
      "-ar", "16000",
      "-b:a", "48k",
      audioName,
    ]);

    const audioData = await ffmpeg.readFile(audioName);
    const audioBlob = new Blob([audioData], {
      type: "audio/mpeg",
    });

    const formData = new FormData();
    formData.append("file", audioBlob, "audio.mp3");

    setMessage("Mengirim audio untuk dibuat subtitle...");

    const response = await fetch("/api/transcribe", {
      method: "POST",
      body: formData,
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Transkripsi gagal.");
    }

    setTranscriptionSegments(result.segments || []);
    setSubtitleText(
      (result.segments || [])
        .map((segment) => segment.text)
        .join(" ")
    );

    setMessage("Subtitle otomatis berhasil dibuat!");

    await ffmpeg.deleteFile(inputName);
    await ffmpeg.deleteFile(audioName);
  } catch (error) {
    console.error(error);
    setTranscriptionError(error.message);
    setMessage("Gagal membuat subtitle otomatis.");
  } finally {
    setIsTranscribing(false);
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
        <div style={{ marginBottom: "20px" }}>
  <input
    type="text"
    placeholder="Tempel link YouTube di sini..."
    value={youtubeURL}
    onChange={(e) => setYoutubeURL(e.target.value)}
    style={{
      width: "100%",
      padding: "14px",
      border: "1px solid #ddd",
      borderRadius: "10px",
      marginBottom: "10px"
    }}
  />

  <button onClick={handleYouTube}>
    ▶ Gunakan Video YouTube
  </button>
  {youtubeVideoId && (
  <div style={{ marginTop: "16px" }}>
    <iframe
      width="100%"
      height="315"
      src={`https://www.youtube-nocookie.com/embed/${youtubeVideoId}`}
      title="YouTube video preview"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
    />
    <p>
      Pratinjau YouTube. Untuk memotong video, unggah file video yang boleh kamu proses.
    </p>
  </div>
)}
</div>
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
  <input
    type="number"
    min="0"
    step="0.1"
    value={start}
    onChange={(e) => setStart(e.target.value)}
  />
</label>

<label>
  Waktu selesai (detik)
  <input
    type="number"
    min="0.1"
    step="0.1"
    value={Number(start) + Number(duration)}
    onChange={(e) => setDuration(Number(e.target.value) - Number(start))}
  />
</label>
</div>
<div style={{ margin: "20px 0" }}>
  <h3>🎬 Pilihan Tampilan Video</h3>

  <div style={{
    display: "flex",
    flexWrap: "wrap",
    gap: "10px"
  }}>
    <button onClick={() => setVideoLayout("fill")}>
      Full Screen
    </button>

    <button onClick={() => setVideoLayout("blur")}>
      Blur Background
    </button>

    <button onClick={() => setVideoLayout("split")}>
      Split Screen
    </button>

  </div>

  <p>
    Tampilan dipilih: {videoLayout}
  </p>
</div>

<div style={{
  display: "grid",
  gridTemplateColumns: "260px minmax(0, 1fr)",
  gap: "20px",
  margin: "24px 0",
  padding: "20px",
  background: "#111116",
  color: "#fff",
  borderRadius: "16px",
  border: "1px solid #30303a"
}}>
  {/* PANEL PENGATURAN */}
  <div>
    <h3 style={{ marginTop: 0 }}>Pengaturan Tampilan</h3>
    <p style={{ color: "#aaa", fontSize: "13px" }}>
      Pilih layout video
    </p>

    {[
      ["fill", "Full Screen"],
      ["blur", "Blur Background"],
      ["split", "Split Screen"],
    ].map(([value, label]) => (
      <button
        key={value}
        onClick={() => setVideoLayout(value)}
        style={{
          display: "block",
          width: "100%",
          padding: "12px",
          marginBottom: "9px",
          borderRadius: "9px",
          border: videoLayout === value
            ? "1px solid #9b7cff"
            : "1px solid #393943",
          background: videoLayout === value
            ? "#39266a"
            : "#202027",
          color: "#fff",
          textAlign: "left",
          cursor: "pointer"
        }}
      >
        {label}
      </button>
    ))}

    <p style={{
      marginTop: "20px",
      fontSize: "12px",
      color: "#aaa"
    }}>
      Rasio video: 9:16
    </p>
   
  </div>

  {/* PANEL PREVIEW */}
  {/* PANEL CUSTOM SUBTITLE */}
<div style={{
  background: "#08080b",
  borderRadius: "12px",
  padding: "18px",
  minWidth: 0
}}>
  <h3>🎨 Custom Subtitle</h3>

  <label>Isi Subtitle</label>
  <textarea
    value={subtitleText}
    onChange={(e) => setSubtitleText(e.target.value)}
    style={{
      width: "100%",
      minHeight: "70px",
      padding: "10px",
      boxSizing: "border-box"
    }}
  />
<button
  onClick={transcribeVideo}
  disabled={isTranscribing || !file}
  style={{
    width: "100%",
    padding: "12px",
    marginTop: "10px",
    background: "#7c3aed",
    color: "white",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer"
  }}
>
  {isTranscribing ? "Sedang Membuat Subtitle..." : "✨ Buat Subtitle Otomatis"}
</button>

{transcriptionError && (
  <p style={{ color: "#ff5555" }}>{transcriptionError}</p>
)}
  <label>Template Subtitle</label>
  <select
    value={subtitleTemplate}
    onChange={(e) => setSubtitleTemplate(e.target.value)}
    style={{ width: "100%", padding: "10px" }}
  >
    <option value="classic">Classic Bold</option>
    <option value="yellow">Viral Yellow</option>
    <option value="box">Clean Box</option>
    <option value="neon">Neon Glow</option>
    <option value="minimal">Minimal Aesthetic</option>
    <option value="pink">Pink Pop</option>
    <option value="podcast">Podcast Pro</option>
    <option value="cinematic">Cinematic</option>
    <option value="highlight">Word Highlight</option>
    <option value="karaoke">Karaoke</option>
    <option value="gaming">Gaming</option>
    <option value="typewriter">Typewriter</option>
  </select>
  <br /><br />

<label>Ukuran Teks: {subtitleFontSize}px</label>
<input
  type="range"
  min="14"
  max="60"
  value={subtitleFontSize}
  onChange={(e) => setSubtitleFontSize(Number(e.target.value))}
/>

<br /><br />

<label>Warna Teks</label>
<input
  type="color"
  value={subtitleColor}
  onChange={(e) => setSubtitleColor(e.target.value)}
/>

<br /><br />

<label>Warna Background</label>
<input
  type="color"
  value={subtitleBackground}
  onChange={(e) => setSubtitleBackground(e.target.value)}
/>

<br /><br />

<label>Posisi Subtitle</label>
<select
  value={subtitlePosition}
  onChange={(e) => setSubtitlePosition(e.target.value)}
>
  <option value="top">Atas</option>
  <option value="center">Tengah</option>
  <option value="bottom">Bawah</option>
</select>

<br /><br />

<label>
  <input
    type="checkbox"
    checked={subtitleBold}
    onChange={(e) => setSubtitleBold(e.target.checked)}
  />
  Teks Tebal
</label>

<br />

<label>
  <input
    type="checkbox"
    checked={subtitleOutline}
    onChange={(e) => setSubtitleOutline(e.target.checked)}
  />
  Outline Hitam
</label>
</div>

  <div style={{
    background: "#08080b",
    borderRadius: "12px",
    padding: "18px",
    minWidth: 0
  }}>
    <h3 style={{ marginTop: 0 }}>Live Preview</h3>

    <div style={{
      width: "100%",
      maxWidth: "300px",
      aspectRatio: "9 / 16",
      margin: "auto",
      position: "relative",
      overflow: "hidden",
      background: "#000",
      borderRadius: "14px",
      border: "1px solid #555"
    }}>
      {videoLayout === "blur" && (
        <video
          src={videoURL}
          muted
          autoPlay
          loop
          playsInline
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            filter: "blur(18px)",
            transform: "scale(1.2)"
          }}
        />
      )}

      {videoLayout === "split" ? (
  <>
    {/* VIDEO BAGIAN ATAS */}
    <video
      src={videoURL}
      muted
      autoPlay
      loop
      playsInline
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "50%",
objectFit: "cover",
display: "block",
margin: 0,
padding: 0,
borderRadius: 0
      }}
    />

    {/* VIDEO BAGIAN BAWAH */}
    <video
      src={videoURL}
      muted
      autoPlay
      loop
      playsInline
      style={{
        position: "absolute",
        top: "50%",
        left: 0,
        width: "100%",
        height: "50%",
        objectFit: "cover",
display: "block",
margin: 0,
padding: 0,
borderRadius: 0
      }}
    />
  </>
) : (
  <video
    src={videoURL}
    muted
    autoPlay
    loop
    playsInline
    style={{
  position: "absolute",
  left: "50%",
  top: "50%",
  width: "100%",
  height: "auto",
  maxWidth: "100%",
  maxHeight: "100%",
  objectFit: "contain",
  transform: "translate(-50%, -63%)",
  zIndex: 1
}}

  />
)}
      {videoURL && subtitleText && (
        <div
          style={{
            position: "absolute",
            left: "5%",
            right: "5%",
            bottom: subtitlePosition === "bottom" ? "12%" : "auto",
            top: subtitlePosition === "top" ? "12%" : "auto",
            transform: subtitlePosition === "center" ? "translateY(-50%)" : "none",
           color:
            subtitleTemplate === "yellow" ? "#FFE500" :
            subtitleTemplate === "neon" ? "#00E5FF" :
            subtitleTemplate === "pink" ? "#FF70A6" :
            subtitleColor,
            fontSize: `${subtitleFontSize}px`,
            fontWeight:
  ["classic", "yellow", "neon", "pink", "podcast", "gaming", "highlight"].includes(subtitleTemplate)
    ? "bold"
    : subtitleBold ? "bold" : "normal",
            textAlign: "center",
            fontFamily: subtitleTemplate === "cinematic"
  ? "Georgia, serif"
  : "Arial, sans-serif",
fontStyle: subtitleTemplate === "minimal" ? "italic" : "normal",
textTransform: subtitleTemplate === "gaming" ? "uppercase" : "none",
letterSpacing: subtitleTemplate === "minimal" ? "1px" : "normal",
            background:
  subtitleTemplate === "box" ? subtitleBackground :
  subtitleTemplate === "highlight" ? "#FFE500" :
  subtitleTemplate === "podcast" ? "rgba(0,0,0,0.75)" :
  "transparent",
            textShadow:
  subtitleTemplate === "neon"
    ? "0 0 8px #00E5FF, 0 0 18px #00E5FF"
    : subtitleTemplate === "gaming"
    ? "3px 3px 0 #000, -3px -3px 0 #000"
    : subtitleOutline
    ? "2px 2px 3px black, -2px -2px 3px black"
    : "none",
            zIndex: 5,
            pointerEvents: "none",
            padding: subtitleTemplate === "box" || subtitleTemplate === "podcast"
  ? "8px 14px"
  : "5px",
borderRadius: subtitleTemplate === "box" || subtitleTemplate === "podcast"
  ? "8px"
  : "0px",
          }}
        >
          {subtitleText}
        </div>
      )}
    </div>

    <p style={{
      textAlign: "center",
      color: "#aaa",
      fontSize: "13px"
    }}>
      Preview: {videoLayout}
    </p>
  </div>
</div>

<button onClick={findScenes} disabled={loading || !file}>
  {loading ? "Sedang menganalisis..." : "✨ AI Clip Finder"}
</button>

<button onClick={cutVideo} disabled={loading}>
  {loading ? "Sedang memproses..." : "✂ Potong Video"}
</button>

          </>
        )}

        <div className="status">{message}</div>
        {clips.length > 0 && (
  <div style={{ marginTop: "20px" }}>
    <h3>✨ Rekomendasi Klip Otomatis</h3>

    {clips.map((clip) => (
      <div
        key={clip.id}
        style={{
          padding: "15px",
          marginTop: "10px",
          background: "#f1f0ff",
          borderRadius: "10px"
        }}
      >
        <strong>Klip {clip.id}</strong>
        <button
  onClick={() => cutRecommendedClip(clip)}
  disabled={loading}
>
  ✂ Potong Klip Ini
</button>
        <p>
          Mulai: {Math.floor(clip.start / 60)}:
          {String(Math.floor(clip.start % 60)).padStart(2, "0")}
        </p>
        <p>Durasi: {clip.duration} detik</p>
      </div>
    ))}
  </div>
)}

{scenes.length > 0 && (
  <div className="scene-results">
    <h3>✨ Rekomendasi Potongan Video</h3>
    {scenes.map((time, index) => (
      <div key={index} style={{
        padding: "12px",
        marginTop: "10px",
        background: "#f1f0ff",
        borderRadius: "10px"
      }}>
        Adegan {index + 1} — Menit {Math.floor(time / 60)}:
        {String(Math.floor(time % 60)).padStart(2, "0")}
        <span style={{ color: "#7168ec" }}> ({time.toFixed(1)} detik)</span>
      </div>
    ))}
  </div>
)}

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
