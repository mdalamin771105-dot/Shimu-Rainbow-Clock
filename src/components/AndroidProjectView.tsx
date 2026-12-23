import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderArchive, Info, Smartphone } from 'lucide-react';
import { AlarmItem, ClockSettings } from '../types';
import {
  downloadAndroidProjectZip,
  generateAndroidProjectFiles,
} from '../utils/androidProjectGenerator';

interface AndroidProjectViewProps {
  settings: ClockSettings;
  alarms: AlarmItem[];
}

export function AndroidProjectView({ settings, alarms }: AndroidProjectViewProps) {
  const files = useMemo(
    () => generateAndroidProjectFiles(settings, alarms),
    [settings, alarms]
  );
  const [selectedPath, setSelectedPath] = useState(files[0].path);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  const selectedFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleDownloadZip = async () => {
    setDownloading(true);
    setDownloadNote(null);
    try {
      const count = await downloadAndroidProjectZip(settings, alarms);
      setDownloadNote(`Downloaded ShimuRainbowClock-AndroidStudio-Project.zip (${count} files).`);
    } catch {
      setDownloadNote('Failed to package ZIP. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* Header banner with honest APK note + ZIP export */}
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-white/10 bg-[#111115] p-6 lg:grid-cols-12 lg:items-center">
        <div className="flex items-start gap-5 lg:col-span-8">
          <img
            src="/src/assets/images/shimu_app_icon_1797856911220.jpg"
            alt="Shimu Rainbow Clock Android App Icon"
            referrerPolicy="no-referrer"
            className="h-20 w-20 shrink-0 rounded-2xl border border-white/15 object-cover shadow-lg"
          />
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-zinc-100">
              Native Android Studio Project (Kotlin)
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
              Includes <strong className="font-medium text-zinc-200">{files.length} production source files</strong>{' '}
              for Android 8.0+ (API 26–34): <span className="text-zinc-200">ShimuClockView</span>,{' '}
              <span className="text-zinc-200">WallpaperService</span>,{' '}
              <span className="text-zinc-200">FloatingClockService</span>,{' '}
              <span className="text-zinc-200">AlarmManager</span> + BootReceiver, adaptive icon, and
              your current theme pre-loaded.
            </p>
            {downloadNote && (
              <p className="mt-2 text-xs font-medium text-emerald-400">{downloadNote}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 lg:col-span-4 lg:items-end">
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={downloading}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-rose-600 disabled:opacity-60 lg:w-auto whitespace-nowrap"
          >
            <FolderArchive className="h-4 w-4" />
            {downloading ? 'Packaging ZIP...' : 'Download Android Project (.zip)'}
          </button>
          <span className="text-[11px] text-zinc-500">
            Package: com.shimu.rainbowclock · minSdk 26
          </span>
        </div>
      </div>

      {/* Honest build transparency notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-xs leading-relaxed text-amber-100/90">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div>
          <strong className="font-semibold text-amber-200">About APK Compilation:</strong> This
          cloud web workspace runs Node.js without Java JDK or the Android SDK, so a compiled binary{' '}
          <code className="font-mono-code text-amber-200">.apk</code> cannot be built directly inside
          this container. Download the complete <strong className="text-white">.zip</strong> above
          and either open it in <strong className="text-white">Android Studio</strong> (Build → Build
          APK) or push it to GitHub — the included{' '}
          <code className="font-mono-code text-amber-200">.github/workflows/build-apk.yml</code>{' '}
          automatically compiles and uploads the installable Release APK.
        </div>
      </div>

      {/* Code explorer */}
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-[#111115] lg:grid-cols-12">
        <div className="max-h-[520px] overflow-y-auto border-b border-white/8 p-3 lg:col-span-4 lg:border-r lg:border-b-0">
          {(['kotlin', 'resources', 'build', 'docs'] as const).map((cat) => {
            const catFiles = files.filter((f) => f.category === cat);
            const heading =
              cat === 'kotlin'
                ? 'Kotlin Source'
                : cat === 'resources'
                  ? 'Android Resources & Manifest'
                  : cat === 'build'
                    ? 'Gradle & APK Workflow'
                    : 'Documentation';
            return (
              <div key={cat} className="mb-4 last:mb-0">
                <div className="px-2.5 py-1 text-[11px] font-medium text-zinc-500">{heading}</div>
                <div className="flex flex-col gap-0.5">
                  {catFiles.map((file) => {
                    const name = file.path.split('/').pop() ?? file.path;
                    const active = file.path === selectedFile.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedPath(file.path)}
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                          active
                            ? 'bg-white/10 font-medium text-white'
                            : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                        }`}
                      >
                        <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        <span className="truncate">{name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-col lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-white/8 px-4 py-3">
            <span className="font-mono-code truncate text-xs text-zinc-300">
              {selectedFile.path}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="font-mono-code max-h-[470px] overflow-auto bg-[#09090b] p-4 text-[12px] leading-relaxed text-zinc-300">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </div>

      {/* Build & Install instructions */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#111115] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Download className="h-4 w-4 text-rose-400" />
            Option 1: Build APK in Android Studio
          </div>
          <ol className="mt-3 list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-zinc-400">
            <li>Extract <span className="text-zinc-200">ShimuRainbowClock-AndroidStudio-Project.zip</span>.</li>
            <li>Open Android Studio → Open → select the extracted folder.</li>
            <li>Wait for Gradle sync to finish automatically.</li>
            <li>Choose <span className="text-zinc-200">Build → Build Bundle(s) / APK(s) → Build APK(s)</span>.</li>
            <li>Install <span className="text-zinc-200">app-release.apk</span> on your Android 8.0+ phone.</li>
          </ol>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111115] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Smartphone className="h-4 w-4 text-rose-400" />
            Option 2: Automatic Cloud Build via GitHub
          </div>
          <ol className="mt-3 list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-zinc-400">
            <li>Create a new GitHub repository and upload the extracted files.</li>
            <li>Open the repository&apos;s <span className="text-zinc-200">Actions</span> tab.</li>
            <li>The included workflow runs <span className="text-zinc-200">gradle assembleRelease</span> automatically.</li>
            <li>Download the artifact <span className="text-zinc-200">ShimuRainbowClock-release-apk</span> directly to your phone.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
