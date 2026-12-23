import JSZip from 'jszip';
import { AlarmItem, ClockSettings } from '../types';

export interface AndroidProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'yaml' | 'markdown' | 'properties';
  category: 'kotlin' | 'resources' | 'build' | 'docs';
  content: string;
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function generateAndroidProjectFiles(
  settings: ClockSettings,
  alarms: AlarmItem[]
): AndroidProjectFile[] {
  const pkg = 'com.shimu.rainbowclock';
  const pkgPath = 'app/src/main/java/com/shimu/rainbowclock';

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "ShimuRainbowClock"
include(":app")
`;

  const rootBuildGradle = `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.0" apply false
}
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;

  const appBuildGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 34

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = 26 // Android 8.0 Oreo and newer
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        viewBinding = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.constraintlayout:constraintlayout:2.1.4")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.3")
}
`;

  const androidManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.SET_WALLPAPER" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <uses-feature
        android:name="android.software.live_wallpaper"
        android:required="false" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.ShimuRainbowClock">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="portrait">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <activity
            android:name=".AlarmRingingActivity"
            android:exported="false"
            android:excludeFromRecents="true"
            android:showWhenLocked="true"
            android:turnScreenOn="true"
            android:theme="@style/Theme.ShimuRainbowClock" />

        <service
            android:name=".ShimuClockWallpaperService"
            android:exported="true"
            android:label="@string/wallpaper_label"
            android:permission="android.permission.BIND_WALLPAPER">
            <intent-filter>
                <action android:name="android.service.wallpaper.WallpaperService" />
            </intent-filter>
            <meta-data
                android:name="android.service.wallpaper"
                android:resource="@xml/shimu_wallpaper" />
        </service>

        <service
            android:name=".FloatingClockService"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Floating overlay analog clock displaying Bangladesh time" />
        </service>

        <receiver
            android:name=".AlarmReceiver"
            android:exported="false" />

        <receiver
            android:name=".BootReceiver"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>
    </application>
</manifest>
`;

  const bengaliTimeFormatterKt = `package ${pkg}

import java.util.Calendar
import java.util.TimeZone

data class DhakaTime(
    val year: Int,
    val monthIndex: Int,
    val dayOfMonth: Int,
    val dayOfWeekIndex: Int,
    val hour24: Int,
    val hour12: Int,
    val minute: Int,
    val second: Int,
    val millisecond: Int
) {
    val fractionalSeconds: Float get() = second + (millisecond / 1000f)
    val remainingSeconds: Float get() = (60f - fractionalSeconds).coerceIn(0f, 60f)

    fun periodBengali(): String = when (hour24) {
        in 4..5 -> "ভোর"
        in 6..11 -> "সকাল"
        in 12..14 -> "দুপুর"
        in 15..17 -> "বিকাল"
        in 18..19 -> "সন্ধ্যা"
        else -> "রাত"
    }

    fun formattedDateBengali(): String {
        val weekday = BengaliTimeFormatter.WEEKDAYS_BN[dayOfWeekIndex]
        val month = BengaliTimeFormatter.MONTHS_BN[monthIndex]
        return "$weekday, \${BengaliTimeFormatter.toBengaliDigits(dayOfMonth)} $month \${BengaliTimeFormatter.toBengaliDigits(year)}"
    }

    fun formattedBanglaCalendarDate(): String {
        val isBeforePohelaBoishakh = monthIndex < 3 || (monthIndex == 3 && dayOfMonth < 14)
        val startGregYear = if (isBeforePohelaBoishakh) year - 1 else year
        val bnYear = startGregYear - 593
        val startCal = Calendar.getInstance(BengaliTimeFormatter.DHAKA_TZ).apply {
            set(startGregYear, Calendar.APRIL, 14, 0, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val curCal = Calendar.getInstance(BengaliTimeFormatter.DHAKA_TZ).apply {
            set(year, monthIndex, dayOfMonth, 0, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        var daysElapsed = ((curCal.timeInMillis - startCal.timeInMillis) / 86_400_000L).toInt().coerceAtLeast(0)
        val yCheck = startGregYear + 1
        val isLeap = (yCheck % 4 == 0 && yCheck % 100 != 0) || yCheck % 400 == 0
        val lengths = intArrayOf(31, 31, 31, 31, 31, 31, 30, 30, 30, 30, if (isLeap) 30 else 29, 30)
        var mIdx = 0
        while (mIdx < 11 && daysElapsed >= lengths[mIdx]) {
            daysElapsed -= lengths[mIdx]
            mIdx++
        }
        val bnDay = daysElapsed + 1
        val bnMonth = BengaliTimeFormatter.BANGLA_CALENDAR_MONTHS[mIdx]
        return "\${BengaliTimeFormatter.toBengaliDigits(bnDay)} $bnMonth \${BengaliTimeFormatter.toBengaliDigits(bnYear)} বঙ্গাব্দ"
    }

    fun formattedHijriDateBengali(): String {
        val hijri = java.time.chrono.HijrahDate.from(java.time.LocalDate.of(year, monthIndex + 1, dayOfMonth))
        val hDay = hijri.get(java.time.temporal.ChronoField.DAY_OF_MONTH)
        val hMonth = hijri.get(java.time.temporal.ChronoField.MONTH_OF_YEAR) - 1
        val hYear = hijri.get(java.time.temporal.ChronoField.YEAR)
        val monthName = BengaliTimeFormatter.HIJRI_MONTHS_BN[hMonth.coerceIn(0, 11)]
        return "\${BengaliTimeFormatter.toBengaliDigits(hDay)} $monthName \${BengaliTimeFormatter.toBengaliDigits(hYear)} হিজরি"
    }

    fun formattedTimeBengali(): String {
        val h = hour12.toString().padStart(2, '0')
        val m = minute.toString().padStart(2, '0')
        val s = second.toString().padStart(2, '0')
        return BengaliTimeFormatter.toBengaliDigits("$h:$m:$s")
    }
}

object BengaliTimeFormatter {
    private val BENGALI_DIGITS = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')
    val NUMERALS_12_BN = arrayOf("১২", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯", "১০", "১১")
    val WEEKDAYS_BN = arrayOf("রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার")
    val MONTHS_BN = arrayOf(
        "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
        "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"
    )
    val BANGLA_CALENDAR_MONTHS = arrayOf(
        "বৈশাখ", "জ্যৈষ্ঠ", "আষাঢ়", "শ্রাবণ", "ভাদ্র", "আশ্বিন",
        "কার্তিক", "অগ্রহায়ণ", "পৌষ", "মাঘ", "ফাল্গুন", "চৈত্র"
    )
    val HIJRI_MONTHS_BN = arrayOf(
        "মুহাররম", "সফর", "রবিউল আউয়াল", "রবিউস সানি", "জমাদিউল আউয়াল", "জমাদিউস সানি",
        "রজব", "শাবান", "রমজান", "শাওয়াল", "জিলকদ", "জিলহজ"
    )

    val DHAKA_TZ: TimeZone = TimeZone.getTimeZone("Asia/Dhaka")

    fun now(): DhakaTime {
        val cal = Calendar.getInstance(DHAKA_TZ)
        val hour24 = cal.get(Calendar.HOUR_OF_DAY)
        val hour12 = if (hour24 % 12 == 0) 12 else hour24 % 12
        return DhakaTime(
            year = cal.get(Calendar.YEAR),
            monthIndex = cal.get(Calendar.MONTH),
            dayOfMonth = cal.get(Calendar.DAY_OF_MONTH),
            dayOfWeekIndex = (cal.get(Calendar.DAY_OF_WEEK) - 1).coerceIn(0, 6),
            hour24 = hour24,
            hour12 = hour12,
            minute = cal.get(Calendar.MINUTE),
            second = cal.get(Calendar.SECOND),
            millisecond = cal.get(Calendar.MILLISECOND)
        )
    }

    fun toBengaliDigits(value: Any): String {
        val raw = value.toString()
        val sb = StringBuilder(raw.length)
        for (ch in raw) {
            if (ch in '0'..'9') sb.append(BENGALI_DIGITS[ch - '0'])
            else sb.append(ch)
        }
        return sb.toString()
    }
}
`;

  const clockPreferencesKt = `package ${pkg}

import android.content.Context
import android.graphics.Color
import org.json.JSONArray
import org.json.JSONObject

data class ClockConfig(
    val backgroundColor: Int = Color.parseColor("${settings.backgroundColor}"),
    val borderColor: Int = Color.parseColor("${settings.borderColor}"),
    val hourHandColor: Int = Color.parseColor("${settings.hourHandColor}"),
    val minuteHandColor: Int = Color.parseColor("${settings.minuteHandColor}"),
    val secondHandColor: Int = Color.parseColor("${settings.secondHandColor}"),
    val progressRingColor: Int = Color.parseColor("${settings.progressRingColor}"),
    val rainbowAnimation: Boolean = ${settings.rainbowAnimation},
    val rainbowFontSizeSp: Float = ${settings.rainbowFontSize}f,
    val rainbowPositionRatio: Float = ${(settings.rainbowPositionY / 100).toFixed(2)}f,
    val clockScalePercent: Int = ${settings.clockSize},
    val brightnessPercent: Int = ${settings.brightness},
    val showDigitalTime: Boolean = ${settings.showDigitalTime},
    val useBengaliDigits: Boolean = ${settings.useBengaliDigits},
    val floatingSizeDp: Int = 196,
    val floatingAlpha: Float = 0.94f,
    val sandColor: Int = Color.parseColor("${settings.sandColor}"),
    val multiColorSand: Boolean = ${settings.multiColorSand !== false},
    val sandWatch4DOrbit: Boolean = ${settings.sandWatch4DOrbit},
    val wallpaperLayout: String = "${settings.wallpaperLayout}",
    val wallpaperTarget: String = "${settings.wallpaperTarget}",
    val mottoText: String = "${(settings.mottoText || 'এখনই শুরু করো! Shimu').replace(/"/g, '\\"')}",
    val mottoOrbitMode: String = "${settings.mottoOrbitMode ?? 'red_ring'}"
)

data class AlarmEntry(
    val id: Int,
    val hour: Int,
    val minute: Int,
    val label: String,
    val enabled: Boolean,
    val soundKey: String
)

class ClockPreferences(context: Context) {
    private val prefs = context.getSharedPreferences("shimu_rainbow_clock_prefs", Context.MODE_PRIVATE)

    fun loadConfig(): ClockConfig = ClockConfig(
        backgroundColor = prefs.getInt("bg_color", Color.parseColor("${settings.backgroundColor}")),
        borderColor = prefs.getInt("border_color", Color.parseColor("${settings.borderColor}")),
        hourHandColor = prefs.getInt("hour_color", Color.parseColor("${settings.hourHandColor}")),
        minuteHandColor = prefs.getInt("minute_color", Color.parseColor("${settings.minuteHandColor}")),
        secondHandColor = prefs.getInt("second_color", Color.parseColor("${settings.secondHandColor}")),
        progressRingColor = prefs.getInt("ring_color", Color.parseColor("${settings.progressRingColor}")),
        rainbowAnimation = prefs.getBoolean("rainbow_anim", ${settings.rainbowAnimation}),
        rainbowFontSizeSp = prefs.getFloat("rainbow_size", ${settings.rainbowFontSize}f),
        rainbowPositionRatio = prefs.getFloat("rainbow_pos", ${(settings.rainbowPositionY / 100).toFixed(2)}f),
        clockScalePercent = prefs.getInt("clock_scale", ${settings.clockSize}),
        brightnessPercent = prefs.getInt("brightness", ${settings.brightness}),
        showDigitalTime = prefs.getBoolean("show_digital", ${settings.showDigitalTime}),
        useBengaliDigits = prefs.getBoolean("bengali_digits", ${settings.useBengaliDigits}),
        floatingSizeDp = prefs.getInt("floating_size_dp", 196),
        floatingAlpha = prefs.getFloat("floating_alpha", 0.94f),
        sandColor = prefs.getInt("sand_color", Color.parseColor("${settings.sandColor}")),
        multiColorSand = prefs.getBoolean("multi_color_sand", ${settings.multiColorSand !== false}),
        sandWatch4DOrbit = prefs.getBoolean("sand_orbit", ${settings.sandWatch4DOrbit}),
        wallpaperLayout = prefs.getString("wallpaper_layout", "${settings.wallpaperLayout}") ?: "both",
        wallpaperTarget = prefs.getString("wallpaper_target", "${settings.wallpaperTarget}") ?: "both"
    )

    fun saveConfig(config: ClockConfig) {
        prefs.edit()
            .putInt("bg_color", config.backgroundColor)
            .putInt("border_color", config.borderColor)
            .putInt("hour_color", config.hourHandColor)
            .putInt("minute_color", config.minuteHandColor)
            .putInt("second_color", config.secondHandColor)
            .putInt("ring_color", config.progressRingColor)
            .putBoolean("rainbow_anim", config.rainbowAnimation)
            .putFloat("rainbow_size", config.rainbowFontSizeSp)
            .putFloat("rainbow_pos", config.rainbowPositionRatio)
            .putInt("clock_scale", config.clockScalePercent)
            .putInt("brightness", config.brightnessPercent)
            .putBoolean("show_digital", config.showDigitalTime)
            .putBoolean("bengali_digits", config.useBengaliDigits)
            .putInt("floating_size_dp", config.floatingSizeDp)
            .putFloat("floating_alpha", config.floatingAlpha)
            .putInt("sand_color", config.sandColor)
            .putBoolean("multi_color_sand", config.multiColorSand)
            .putBoolean("sand_orbit", config.sandWatch4DOrbit)
            .putString("wallpaper_layout", config.wallpaperLayout)
            .putString("wallpaper_target", config.wallpaperTarget)
            .apply()
    }

    fun loadAlarms(): MutableList<AlarmEntry> {
        val raw = prefs.getString("alarms_json", null)
        if (raw.isNullOrEmpty()) {
            return mutableListOf(
                ${
                  alarms.length > 0
                    ? alarms
                        .map(
                          (a, i) =>
                            `AlarmEntry(${i + 1}, ${a.hour}, ${a.minute}, "${a.label.replace(/"/g, '\\"')}", ${a.enabled}, "${a.soundId}")`
                        )
                        .join(',\n                ')
                    : 'AlarmEntry(1, 6, 30, "Morning Start", true, "classic_bell")'
                }
            )
        }
        val list = mutableListOf<AlarmEntry>()
        val arr = JSONArray(raw)
        for (i in 0 until arr.length()) {
            val obj = arr.getJSONObject(i)
            list.add(
                AlarmEntry(
                    id = obj.getInt("id"),
                    hour = obj.getInt("hour"),
                    minute = obj.getInt("minute"),
                    label = obj.optString("label", "Alarm"),
                    enabled = obj.optBoolean("enabled", true),
                    soundKey = obj.optString("soundKey", "classic_bell")
                )
            )
        }
        return list
    }

    fun saveAlarms(alarms: List<AlarmEntry>) {
        val arr = JSONArray()
        for (a in alarms) {
            val obj = JSONObject()
                .put("id", a.id)
                .put("hour", a.hour)
                .put("minute", a.minute)
                .put("label", a.label)
                .put("enabled", a.enabled)
                .put("soundKey", a.soundKey)
            arr.put(obj)
        }
        prefs.edit().putString("alarms_json", arr.toString()).apply()
    }
}
`;

  const shimuClockViewKt = `package ${pkg}

import android.content.Context
import android.graphics.*
import android.os.SystemClock
import android.util.AttributeSet
import android.view.Choreographer
import android.view.View
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

class ShimuClockView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr), Choreographer.FrameCallback {

    var config: ClockConfig = ClockPreferences(context).loadConfig()
        set(value) {
            field = value
            invalidate()
        }

    var isCompactMode: Boolean = false
    var compassHeadingDeg: Float = 0f
    var qiblaBearingDeg: Float = 277.6f
    var hijriDateLabel: String = ""
    var currentPrayerLabel: String = ""
    var nextPrayerLabel: String = ""
    var temperatureText: String = "--°"
    var isDaytimeOverride: Boolean? = null
    var dialBitmap: Bitmap? = null
    private val dialClipPath = Path()

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val bezelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val progressPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }
    private val tickPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND }
    private val numeralPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    private val rainbowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    private val handPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND }
    private val digitalPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    private val datePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER }
    private val sparklePaint = Paint(Paint.ANTI_ALIAS_FLAG)

    private val rainbowColors = intArrayOf(
        Color.parseColor("#A855F7"), // Violet
        Color.parseColor("#6366F1"), // Indigo
        Color.parseColor("#3B82F6"), // Blue
        Color.parseColor("#22C55E"), // Green
        Color.parseColor("#EAB308"), // Yellow
        Color.parseColor("#F97316"), // Orange
        Color.parseColor("#EF4444"), // Red
        Color.parseColor("#A855F7")
    )

    private val matrix = Matrix()
    private val arcRect = RectF()
    private var running = false
    private val startTime = SystemClock.uptimeMillis()

    init {
        setLayerType(LAYER_TYPE_HARDWARE, null)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        running = true
        Choreographer.getInstance().postFrameCallback(this)
    }

    override fun onDetachedFromWindow() {
        running = false
        Choreographer.getInstance().removeFrameCallback(this)
        super.onDetachedFromWindow()
    }

    override fun doFrame(frameTimeNanos: Long) {
        if (!running) return
        invalidate()
        Choreographer.getInstance().postFrameCallback(this)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        val cx = w / 2f
        val cy = h / 2f
        val radius = min(w, h) * 0.44f
        val time = BengaliTimeFormatter.now()
        val elapsedSec = (SystemClock.uptimeMillis() - startTime) / 1000f

        alpha = (config.brightnessPercent / 100f).coerceIn(0.4f, 1.0f)

        // Dial background circle
        bgPaint.color = config.backgroundColor
        canvas.drawCircle(cx, cy, radius * 1.05f, bgPaint)

        // Optional custom photo clipped inside the circular dial
        dialBitmap?.let { bmp ->
            dialClipPath.reset()
            dialClipPath.addCircle(cx, cy, radius * 1.02f, Path.Direction.CW)
            canvas.save()
            canvas.clipPath(dialClipPath)
            val dst = RectF(cx - radius * 1.02f, cy - radius * 1.02f, cx + radius * 1.02f, cy + radius * 1.02f)
            canvas.drawBitmap(bmp, null, dst, bgPaint)
            canvas.drawColor(Color.argb(100, 9, 9, 11))
            canvas.restore()
        }

        // Outer metallic border
        bezelPaint.color = config.borderColor
        bezelPaint.strokeWidth = radius * 0.032f
        canvas.drawCircle(cx, cy, radius * 1.05f, bezelPaint)

        // Countdown track ring
        trackPaint.color = Color.argb(28, 255, 255, 255)
        trackPaint.strokeWidth = radius * 0.048f
        arcRect.set(cx - radius * 0.96f, cy - radius * 0.96f, cx + radius * 0.96f, cy + radius * 0.96f)
        canvas.drawOval(arcRect, trackPaint)

        // Red circular countdown arc: decreases clockwise from 12 o'clock (360° -> 0°)
        val remainingFraction = time.remainingSeconds / 60f
        val elapsedFraction = 1f - remainingFraction
        val sweepDegrees = remainingFraction * 360f
        val startAngle = -90f + elapsedFraction * 360f
        progressPaint.color = config.progressRingColor
        progressPaint.strokeWidth = radius * 0.048f
        progressPaint.setShadowLayer(radius * 0.055f, 0f, 0f, config.progressRingColor)
        if (sweepDegrees > 0.2f) {
            canvas.drawArc(arcRect, startAngle, sweepDegrees, false, progressPaint)
        }
        progressPaint.clearShadowLayer()

        // Minute and hour tick marks
        for (i in 0 until 60) {
            val angle = Math.toRadians(i * 6.0 - 90.0)
            val isHour = i % 5 == 0
            val rInner = radius * (if (isHour) 0.80f else 0.85f)
            val rOuter = radius * 0.89f
            tickPaint.strokeWidth = radius * (if (isHour) 0.015f else 0.007f)
            tickPaint.color = if (isHour) Color.argb(215, 244, 244, 246) else Color.argb(72, 244, 244, 246)
            canvas.drawLine(
                cx + (cos(angle) * rInner).toFloat(),
                cy + (sin(angle) * rInner).toFloat(),
                cx + (cos(angle) * rOuter).toFloat(),
                cy + (sin(angle) * rOuter).toFloat(),
                tickPaint
            )
        }

        // Numerals (Bengali or English)
        numeralPaint.textSize = radius * 0.12f
        numeralPaint.color = Color.parseColor("#F4F4F6")
        val textOffset = (numeralPaint.descent() + numeralPaint.ascent()) / 2f
        for (i in 0 until 12) {
            val angle = Math.toRadians(i * 30.0 - 90.0)
            val numR = radius * 0.69f
            val label = if (config.useBengaliDigits) BengaliTimeFormatter.NUMERALS_12_BN[i]
            else if (i == 0) "12" else i.toString()
            canvas.drawText(
                label,
                cx + (cos(angle) * numR).toFloat(),
                cy + (sin(angle) * numR).toFloat() - textOffset,
                numeralPaint
            )
        }

        // Live East-West-North-South + Qibla Compass Ring inside the dial
        val compassR = radius * 0.56f
        trackPaint.color = Color.argb(42, 255, 255, 255)
        trackPaint.strokeWidth = 1.6f
        canvas.drawCircle(cx, cy, compassR, trackPaint)
        val cardinalLabels = arrayOf("উ", "পূ", "দ", "প")
        val cardinalColors = intArrayOf(
            Color.parseColor("#F87171"),
            Color.parseColor("#FBBF24"),
            Color.parseColor("#D4D4D8"),
            Color.parseColor("#38BDF8")
        )
        canvas.save()
        canvas.rotate(-compassHeadingDeg, cx, cy)
        numeralPaint.textSize = radius * 0.056f
        val cOff = (numeralPaint.descent() + numeralPaint.ascent()) / 2f
        for (idx in 0..3) {
            val ang = Math.toRadians(idx * 90.0 - 90.0)
            val lx = cx + (cos(ang) * compassR).toFloat()
            val ly = cy + (sin(ang) * compassR).toFloat()
            canvas.save()
            canvas.rotate(compassHeadingDeg, lx, ly)
            numeralPaint.color = cardinalColors[idx]
            canvas.drawText(cardinalLabels[idx], lx, ly - cOff, numeralPaint)
            canvas.restore()
        }
        val qAng = Math.toRadians(qiblaBearingDeg.toDouble() - 90.0)
        sparklePaint.color = Color.parseColor("#10B981")
        canvas.drawCircle(
            cx + (cos(qAng) * compassR).toFloat(),
            cy + (sin(qAng) * compassR).toFloat(),
            radius * 0.022f,
            sparklePaint
        )
        canvas.restore()

        // Rainbow Glowing Animated Text orbiting according to user's selected mode
        val motto = config.mottoText.ifBlank { "এখনই শুরু করো! Shimu" }
        val orbitR = radius * 1.13f
        val scaleFactor = radius / 200f
        rainbowPaint.textSize = config.rainbowFontSizeSp * scaleFactor * 1.08f
        val shader = LinearGradient(
            cx - orbitR, cy - orbitR, cx + orbitR, cy + orbitR,
            rainbowColors, null, Shader.TileMode.REPEAT
        )
        if (config.rainbowAnimation) {
            matrix.setTranslate((elapsedSec * 90f) % (radius * 1.1f), 0f)
            shader.setLocalMatrix(matrix)
            val glowAlpha = ((sin(elapsedSec * 3.0) * 0.5 + 0.5) * 140 + 90).toInt()
            rainbowPaint.setShadowLayer(radius * 0.045f, 0f, 0f, Color.argb(glowAlpha, 168, 85, 247))
        } else {
            rainbowPaint.clearShadowLayer()
        }
        rainbowPaint.shader = shader
        val orbitPath = Path().apply {
            addCircle(cx, cy, orbitR, Path.Direction.CW)
        }
        val orbitAngle = when (config.mottoOrbitMode) {
            "static" -> 0f
            "clockwise" -> time.fractionalSeconds * 6f
            else -> elapsedFraction * 360f
        }
        canvas.save()
        canvas.rotate(orbitAngle - 90f, cx, cy)
        val halfCircum = (Math.PI * orbitR).toFloat()
        canvas.drawTextOnPath(motto, orbitPath, halfCircum * 0.5f, 0f, rainbowPaint)
        canvas.restore()
        rainbowPaint.shader = null
        rainbowPaint.clearShadowLayer()

        // Arabic (Hijri) date + recent prayer elapsed + next prayer remaining inside upper-middle dial
        if (hijriDateLabel.isNotEmpty() || currentPrayerLabel.isNotEmpty() || nextPrayerLabel.isNotEmpty()) {
            if (hijriDateLabel.isNotEmpty()) {
                datePaint.textSize = radius * 0.060f
                datePaint.color = Color.parseColor("#FDE68A")
                canvas.drawText(hijriDateLabel, cx, cy - radius * 0.27f, datePaint)
            }
            datePaint.textSize = radius * 0.055f
            if (currentPrayerLabel.isNotEmpty()) {
                datePaint.color = Color.parseColor("#FCD34D")
                canvas.drawText(currentPrayerLabel, cx, cy - radius * 0.19f, datePaint)
            }
            if (nextPrayerLabel.isNotEmpty()) {
                datePaint.color = Color.parseColor("#6EE7B7")
                canvas.drawText(nextPrayerLabel, cx, cy - radius * 0.115f, datePaint)
            }
        }

        // Live temperature & Day/Night Sun/Moon icon inside the left side of the dial
        val isDayNow = isDaytimeOverride ?: (time.hour24 in 6..17)
        val wx = cx - radius * 0.34f
        val wy = cy - radius * 0.025f
        val iconR = radius * 0.045f
        if (isDayNow) {
            handPaint.color = Color.parseColor("#FCD34D")
            handPaint.strokeWidth = radius * 0.01f
            canvas.drawCircle(wx, wy, iconR * 0.72f, handPaint)
            for (r in 0..7) {
                val rad = Math.toRadians((r * 45).toDouble())
                val x1 = wx + (cos(rad) * iconR * 1.05).toFloat()
                val y1 = wy + (sin(rad) * iconR * 1.05).toFloat()
                val x2 = wx + (cos(rad) * iconR * 1.48).toFloat()
                val y2 = wy + (sin(rad) * iconR * 1.48).toFloat()
                canvas.drawLine(x1, y1, x2, y2, handPaint)
            }
        } else {
            // Crescent moon using overlapping circles
            val moonLayer = canvas.saveLayer(wx - iconR * 1.6f, wy - iconR * 1.6f, wx + iconR * 1.6f, wy + iconR * 1.6f, null)
            sparklePaint.color = Color.parseColor("#BAE6FD")
            canvas.drawCircle(wx, wy, iconR * 0.95f, sparklePaint)
            sparklePaint.color = config.backgroundColor
            canvas.drawCircle(wx + iconR * 0.42f, wy - iconR * 0.28f, iconR * 0.80f, sparklePaint)
            canvas.restoreToCount(moonLayer)
        }
        datePaint.textSize = radius * 0.064f
        datePaint.color = if (isDayNow) Color.parseColor("#FDE68A") else Color.parseColor("#E0F2FE")
        canvas.drawText(temperatureText, wx, wy + iconR * 2.55f, datePaint)

        // Digital Time (Strict 12-hour format) & Bengali Date inside lower dial
        if (config.showDigitalTime && !isCompactMode) {
            digitalPaint.textSize = radius * 0.145f
            digitalPaint.color = Color.parseColor("#F4F4F6")
            val ampm = if (time.hour24 >= 12) "PM" else "AM"
            val digitalLabel = if (config.useBengaliDigits) "\${time.periodBengali()} \${time.formattedTimeBengali()}"
            else "%02d:%02d:%02d %s".format(time.hour12, time.minute, time.second, ampm)
            canvas.drawText(digitalLabel, cx, cy + radius * 0.36f, digitalPaint)

            datePaint.textSize = radius * 0.072f
            datePaint.color = Color.argb(185, 244, 244, 246)
            canvas.drawText(time.formattedDateBengali(), cx, cy + radius * 0.47f, datePaint)

            datePaint.textSize = radius * 0.068f
            datePaint.color = Color.parseColor("#FCD34D")
            canvas.drawText(time.formattedBanglaCalendarDate(), cx, cy + radius * 0.56f, datePaint)
        }

        // Smooth Hands
        val hourAngle = ((time.hour12 % 12) + time.minute / 60f + time.fractionalSeconds / 3600f) * 30f
        val minuteAngle = (time.minute + time.fractionalSeconds / 60f) * 6f
        val secondAngle = time.second * 6f

        drawHand(canvas, cx, cy, hourAngle, radius * 0.46f, radius * 0.06f, radius * 0.036f, config.hourHandColor)
        drawHand(canvas, cx, cy, minuteAngle, radius * 0.68f, radius * 0.09f, radius * 0.025f, config.minuteHandColor)
        drawHand(canvas, cx, cy, secondAngle, radius * 0.80f, radius * 0.18f, radius * 0.012f, config.secondHandColor)

        // Center cap
        handPaint.color = config.hourHandColor
        canvas.drawCircle(cx, cy, radius * 0.042f, handPaint)
        handPaint.color = config.secondHandColor
        canvas.drawCircle(cx, cy, radius * 0.02f, handPaint)
    }

    private fun drawHand(
        canvas: Canvas,
        cx: Float,
        cy: Float,
        degrees: Float,
        length: Float,
        tail: Float,
        stroke: Float,
        color: Int
    ) {
        canvas.save()
        canvas.rotate(degrees, cx, cy)
        handPaint.color = color
        handPaint.strokeWidth = stroke
        canvas.drawLine(cx, cy + tail, cx, cy - length, handPaint)
        canvas.restore()
    }
}
`;

  const sandWatchViewKt = `package ${pkg}

import android.content.Context
import android.graphics.*
import android.os.SystemClock
import android.util.AttributeSet
import android.view.Choreographer
import android.view.View
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin

class SandWatch4DView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr), Choreographer.FrameCallback {

    var config: ClockConfig = ClockPreferences(context).loadConfig()
        set(value) {
            field = value
            invalidate()
        }

    private val bulbPath = Path()
    private val glassPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val sandPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val capPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val orbitPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val beadPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND }

    private var running = false
    private var lastMinute = -1
    private var flipStartMs = -1L
    private val startMs = SystemClock.uptimeMillis()

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        running = true
        Choreographer.getInstance().postFrameCallback(this)
    }

    override fun onDetachedFromWindow() {
        running = false
        Choreographer.getInstance().removeFrameCallback(this)
        super.onDetachedFromWindow()
    }

    override fun doFrame(frameTimeNanos: Long) {
        if (!running) return
        invalidate()
        Choreographer.getInstance().postFrameCallback(this)
    }

    private fun buildBulbPath(cx: Float, cy: Float, halfW: Float, bulbH: Float) {
        val neckW = halfW * 0.09f
        bulbPath.reset()
        bulbPath.moveTo(cx - halfW * 0.84f, cy - bulbH)
        bulbPath.cubicTo(
            cx - halfW * 0.92f, cy - bulbH * 0.38f,
            cx - neckW * 2.5f, cy - bulbH * 0.14f,
            cx - neckW, cy
        )
        bulbPath.cubicTo(
            cx - neckW * 2.5f, cy + bulbH * 0.14f,
            cx - halfW * 0.92f, cy + bulbH * 0.38f,
            cx - halfW * 0.84f, cy + bulbH
        )
        bulbPath.lineTo(cx + halfW * 0.84f, cy + bulbH)
        bulbPath.cubicTo(
            cx + halfW * 0.92f, cy + bulbH * 0.38f,
            cx + neckW * 2.5f, cy + bulbH * 0.14f,
            cx + neckW, cy
        )
        bulbPath.cubicTo(
            cx + neckW * 2.5f, cy - bulbH * 0.14f,
            cx + halfW * 0.92f, cy - bulbH * 0.38f,
            cx + halfW * 0.84f, cy - bulbH
        )
        bulbPath.close()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        val time = BengaliTimeFormatter.now()
        val nowMs = SystemClock.uptimeMillis()
        val t = (nowMs - startMs) / 1000f

        if (lastMinute == -1) lastMinute = time.minute
        else if (lastMinute != time.minute) {
            lastMinute = time.minute
            flipStartMs = nowMs
        }

        val flipProgress = if (flipStartMs >= 0L) {
            val dt = (nowMs - flipStartMs) / 880f
            if (dt >= 1f) {
                flipStartMs = -1L
                0f
            } else {
                if (dt < 0.5f) 4f * dt * dt * dt else 1f - (-2f * dt + 2f).pow(3) / 2f
            }
        } else 0f

        val cx = w / 2f
        val cy = h / 2f
        val halfW = w * 0.34f
        val bulbH = h * 0.36f
        val remainingFrac = (time.remainingSeconds / 60f).coerceIn(0f, 1f)
        val elapsedFrac = 1f - remainingFrac

        canvas.save()
        if (flipProgress > 0f) {
            canvas.rotate(flipProgress * 180f, cx, cy)
        }

        // 4D orbital depth ellipses around waist
        for (i in 0..1) {
            canvas.save()
            canvas.translate(cx, cy)
            canvas.rotate((if (i == 0) 18f else -18f) + if (config.sandWatch4DOrbit) sin(t * 0.7f + i) * 7f else 0f)
            val rx = halfW * (if (i == 0) 1.18f else 1.0f)
            val ry = bulbH * (if (i == 0) 0.19f else 0.13f)
            orbitPaint.strokeWidth = 2.5f
            orbitPaint.color = if (i == 0) Color.argb(90, 245, 158, 11) else Color.argb(90, 239, 68, 68)
            canvas.drawOval(-rx, -ry, rx, ry, orbitPaint)
            val theta = (time.fractionalSeconds / 60f) * Math.PI * 2.0 + if (i == 0) 0.0 else Math.PI
            beadPaint.color = if (i == 0) config.sandColor else config.progressRingColor
            canvas.drawCircle((cos(theta) * rx).toFloat(), (sin(theta) * ry).toFloat(), 5.5f, beadPaint)
            canvas.restore()
        }

        buildBulbPath(cx, cy, halfW, bulbH)
        glassPaint.color = Color.argb(190, 14, 16, 24)
        canvas.drawPath(bulbPath, glassPaint)

        canvas.save()
        canvas.clipPath(bulbPath)

        val rainbowSand = intArrayOf(
            Color.parseColor("#EF4444"),
            Color.parseColor("#F97316"),
            Color.parseColor("#EAB308"),
            Color.parseColor("#22C55E"),
            Color.parseColor("#38BDF8"),
            Color.parseColor("#6366F1"),
            Color.parseColor("#A855F7")
        )
        val activeColorIdx = ((elapsedFrac * rainbowSand.size).toInt()).coerceIn(0, rainbowSand.size - 1)

        // Top sand chamber draining smoothly 60s -> 0s (multi-color rainbow strata)
        if (remainingFrac > 0.01f) {
            val sandH = bulbH * 0.80f * remainingFrac.pow(0.72f)
            if (config.multiColorSand) {
                sandPaint.shader = LinearGradient(
                    cx, cy - bulbH * 0.85f, cx, cy,
                    rainbowSand.reversedArray(), null, Shader.TileMode.CLAMP
                )
            } else {
                sandPaint.shader = null
                sandPaint.color = config.sandColor
            }
            canvas.drawRect(cx - halfW, cy - sandH, cx + halfW, cy + 2f, sandPaint)
            sandPaint.shader = null
        }

        // Bottom sand mound rising smoothly 0s -> 60s (accumulating multi-color layers)
        if (elapsedFrac > 0.01f) {
            val moundH = bulbH * 0.78f * elapsedFrac.pow(0.76f)
            val mound = Path().apply {
                moveTo(cx - halfW, cy + bulbH + 2f)
                quadTo(cx, cy + bulbH - moundH * 1.4f, cx + halfW, cy + bulbH + 2f)
                close()
            }
            if (config.multiColorSand) {
                sandPaint.shader = LinearGradient(
                    cx, cy + bulbH, cx, cy + bulbH - bulbH * 0.82f,
                    rainbowSand, null, Shader.TileMode.CLAMP
                )
            } else {
                sandPaint.shader = null
                sandPaint.color = config.sandColor
            }
            canvas.drawPath(mound, sandPaint)
            sandPaint.shader = null
        }

        // Realistic granular falling sand stream, gravity-accelerated specks, micro-bounces & slope-rolling grains
        if (remainingFrac > 0.008f && flipProgress == 0f) {
            val streamBottomY = (cy + bulbH - (bulbH * 0.78f * elapsedFrac.pow(0.76f))).coerceAtLeast(cy + 12f)
            val streamSpan = (streamBottomY - cy).coerceAtLeast(10f)
            val activeSandColor = if (config.multiColorSand) rainbowSand[activeColorIdx] else config.sandColor

            // Fine tapered sand column core
            sandPaint.shader = null
            sandPaint.color = Color.argb(210, Color.red(activeSandColor), Color.green(activeSandColor), Color.blue(activeSandColor))
            val streamPath = Path().apply {
                moveTo(cx - 1.5f, cy - 2f)
                lineTo(cx + 1.5f, cy - 2f)
                lineTo(cx + 2.6f, streamBottomY)
                lineTo(cx - 2.6f, streamBottomY)
                close()
            }
            canvas.drawPath(streamPath, sandPaint)

            // Delicate sunlit hairline glint inside the sand stream
            beadPaint.color = Color.argb(72, 255, 255, 255)
            beadPaint.strokeWidth = 1f
            canvas.drawLine(cx - 0.5f, cy, cx - 0.3f, streamBottomY - 2f, beadPaint)

            // Dense micro-grains falling under gravity (realistic granular cascade)
            for (p in 0..55) {
                val rawPhase = ((t * (1.15f + (p % 7) * 0.14f) + p * 0.091f) % 1f)
                val fracY = rawPhase * rawPhase * 0.65f + rawPhase * 0.35f // gravity acceleration
                val py = cy + fracY * streamSpan
                val spread = 1f + fracY * 1.45f
                val offsetNorm = (((p * 37) % 100) / 100f - 0.5f) * 3.4f
                val px = cx + offsetNorm * spread + sin(t * 4f + p * 1.7f) * 0.4f
                val glint = sin(t * (6f + (p % 5) * 1.6f) + p * 2.3f)
                val baseColor = if (config.multiColorSand) {
                    rainbowSand[(activeColorIdx + (if (p % 4 == 0) 1 else 0)) % rainbowSand.size]
                } else {
                    config.sandColor
                }
                beadPaint.color = if (glint > 0.94f) Color.argb(215, 255, 255, 255) else baseColor
                val r = if (p % 5 == 0) 1.6f else 1.15f
                canvas.drawCircle(px, py, r, beadPaint)
            }

            // Tiny physical micro-bounce & slope-rolling grains at the cone peak
            for (s in 0..13) {
                val life = ((t * (1.6f + (s % 4) * 0.35f) + s * 0.17f) % 1f)
                val dir = if (s % 2 == 0) -1f else 1f
                val sx = cx + dir * life * (if (s < 7) 8f + (s % 3) * 4f else halfW * 0.65f)
                val sy = if (s < 7) {
                    streamBottomY - sin(life * PI.toFloat()) * (5f + (s % 3) * 3f)
                } else {
                    streamBottomY + life * (bulbH * 0.28f)
                }
                val fade = (1f - life).coerceIn(0f, 1f)
                beadPaint.color = Color.argb((fade * 210).toInt(), Color.red(activeSandColor), Color.green(activeSandColor), Color.blue(activeSandColor))
                canvas.drawCircle(sx, sy, 1.25f, beadPaint)
            }
        }

        canvas.restore()

        // Outer glass highlight border
        borderPaint.strokeWidth = 4f
        borderPaint.shader = LinearGradient(
            cx - halfW, cy - bulbH, cx + halfW, cy + bulbH,
            intArrayOf(Color.argb(160, 255, 255, 255), config.sandColor, Color.parseColor("#A855F7"), Color.argb(140, 255, 255, 255)),
            null,
            Shader.TileMode.CLAMP
        )
        canvas.drawPath(bulbPath, borderPaint)
        borderPaint.shader = null

        // Brushed titanium top & bottom caps
        capPaint.shader = LinearGradient(
            cx - halfW, 0f, cx + halfW, 0f,
            intArrayOf(Color.parseColor("#18181B"), Color.parseColor("#A1A1AA"), Color.parseColor("#18181B")),
            null,
            Shader.TileMode.CLAMP
        )
        canvas.drawRoundRect(cx - halfW * 1.08f, cy - bulbH - 14f, cx + halfW * 1.08f, cy - bulbH + 2f, 8f, 8f, capPaint)
        canvas.drawRoundRect(cx - halfW * 1.08f, cy + bulbH - 2f, cx + halfW * 1.08f, cy + bulbH + 14f, 8f, 8f, capPaint)
        capPaint.shader = null

        canvas.restore()
    }
}
`;

  const wallpaperServiceKt = `package ${pkg}

import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Canvas
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.service.wallpaper.WallpaperService
import android.view.SurfaceHolder
import android.view.View

class ShimuClockWallpaperService : WallpaperService() {
    override fun onCreateEngine(): Engine = ClockWallpaperEngine()

    inner class ClockWallpaperEngine : Engine() {
        private val handler = Handler(Looper.getMainLooper())
        private val prefs = ClockPreferences(applicationContext)
        private val clockView = ShimuClockView(applicationContext)
        private val sandWatchView = SandWatch4DView(applicationContext)
        private var visible = false
        private var isScreenLocked = true

        private val lockUnlockReceiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                when (intent.action) {
                    Intent.ACTION_SCREEN_OFF -> {
                        isScreenLocked = true
                        handler.removeCallbacks(drawRunnable)
                    }
                    Intent.ACTION_SCREEN_ON -> {
                        val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
                        isScreenLocked = km.isKeyguardLocked
                        if (visible) handler.post(drawRunnable)
                    }
                    Intent.ACTION_USER_PRESENT -> {
                        isScreenLocked = false
                        if (visible) drawFrame()
                    }
                }
            }
        }

        private val drawRunnable = object : Runnable {
            override fun run() {
                drawFrame()
                if (visible) {
                    // ~30fps keeps smooth sweep and 4D sand watch motion while preserving battery
                    handler.postDelayed(this, 33L)
                }
            }
        }

        override fun onCreate(surfaceHolder: SurfaceHolder) {
            super.onCreate(surfaceHolder)
            val filter = IntentFilter().apply {
                addAction(Intent.ACTION_SCREEN_OFF)
                addAction(Intent.ACTION_SCREEN_ON)
                addAction(Intent.ACTION_USER_PRESENT)
            }
            registerReceiver(lockUnlockReceiver, filter)
        }

        override fun onDestroy() {
            try {
                unregisterReceiver(lockUnlockReceiver)
            } catch (_: IllegalArgumentException) {
            }
            handler.removeCallbacks(drawRunnable)
            super.onDestroy()
        }

        override fun onVisibilityChanged(visible: Boolean) {
            this.visible = visible
            handler.removeCallbacks(drawRunnable)
            if (visible) {
                val cfg = prefs.loadConfig()
                clockView.config = cfg
                sandWatchView.config = cfg
                val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
                isScreenLocked = km.isKeyguardLocked
                handler.post(drawRunnable)
            }
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            visible = false
            handler.removeCallbacks(drawRunnable)
            super.onSurfaceDestroyed(holder)
        }

        private fun drawFrame() {
            val holder = surfaceHolder
            var canvas: Canvas? = null
            try {
                canvas = holder.lockCanvas()
                if (canvas != null) {
                    val cfg = clockView.config
                    // Darker obsidian scrim when locked for OLED lock-screen clarity
                    canvas.drawColor(if (isScreenLocked) Color.parseColor("#050508") else Color.parseColor("#09090B"))

                    val showClock = cfg.wallpaperLayout == "clock" || cfg.wallpaperLayout == "both"
                    val showSand = cfg.wallpaperLayout == "sandwatch" || cfg.wallpaperLayout == "both"

                    if (showClock && showSand) {
                        val clockSize = (minOf(canvas.width, canvas.height) * 0.72f).toInt()
                        val left = (canvas.width - clockSize) / 2
                        val top = (canvas.height * 0.14f).toInt()
                        drawView(canvas, clockView, left, top, clockSize, clockSize)

                        val sandW = (canvas.width * 0.44f).toInt()
                        val sandH = (sandW * 1.32f).toInt()
                        val sandLeft = (canvas.width - sandW) / 2
                        val sandTop = top + clockSize + (canvas.height * 0.02f).toInt()
                        drawView(canvas, sandWatchView, sandLeft, sandTop, sandW, sandH)
                    } else if (showClock) {
                        val size = minOf(canvas.width, canvas.height)
                        val left = (canvas.width - size) / 2
                        val top = (canvas.height - size) / 2 - (canvas.height * 0.06f).toInt()
                        drawView(canvas, clockView, left, top, size, size)
                    } else if (showSand) {
                        val sandW = (canvas.width * 0.72f).toInt()
                        val sandH = (sandW * 1.35f).toInt()
                        drawView(canvas, sandWatchView, (canvas.width - sandW) / 2, (canvas.height - sandH) / 2, sandW, sandH)
                    }
                }
            } finally {
                if (canvas != null) {
                    holder.unlockCanvasAndPost(canvas)
                }
            }
        }

        private fun drawView(canvas: Canvas, view: View, left: Int, top: Int, w: Int, h: Int) {
            view.measure(
                View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY)
            )
            view.layout(0, 0, w, h)
            canvas.save()
            canvas.translate(left.toFloat(), top.toFloat())
            view.draw(canvas)
            canvas.restore()
        }
    }
}
`;

  const floatingServiceKt = `package ${pkg}

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import androidx.core.app.NotificationCompat

class FloatingClockService : Service() {

    private lateinit var windowManager: WindowManager
    private lateinit var clockView: ShimuClockView
    private lateinit var params: WindowManager.LayoutParams

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Shimu Rainbow Clock")
            .setContentText("Floating Dhaka clock is active")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .build()
        startForeground(NOTIFICATION_ID, notification)

        val prefs = ClockPreferences(this)
        val cfg = prefs.loadConfig()
        val sizePx = (cfg.floatingSizeDp * resources.displayMetrics.density).toInt()

        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        clockView = ShimuClockView(this).apply {
            isCompactMode = false
            config = cfg
            alpha = cfg.floatingAlpha
        }

        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        params = WindowManager.LayoutParams(
            sizePx,
            sizePx,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 48
            y = 180
        }

        attachDragListener()
        windowManager.addView(clockView, params)
    }

    private fun attachDragListener() {
        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f

        clockView.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    touchX = event.rawX
                    touchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = initialX + (event.rawX - touchX).toInt()
                    params.y = initialY + (event.rawY - touchY).toInt()
                    windowManager.updateViewLayout(clockView, params)
                    true
                }
                else -> false
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_UPDATE_STYLE) {
            val prefs = ClockPreferences(this)
            val cfg = prefs.loadConfig()
            val sizePx = (cfg.floatingSizeDp * resources.displayMetrics.density).toInt()
            params.width = sizePx
            params.height = sizePx
            clockView.alpha = cfg.floatingAlpha
            clockView.config = cfg
            windowManager.updateViewLayout(clockView, params)
        }
        return START_STICKY
    }

    override fun onDestroy() {
        if (::clockView.isInitialized) {
            windowManager.removeView(clockView)
        }
        super.onDestroy()
    }

    private fun createNotificationChannel() {
        val manager = getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Floating Clock",
            NotificationManager.IMPORTANCE_LOW
        )
        manager.createNotificationChannel(channel)
    }

    companion object {
        const val CHANNEL_ID = "shimu_floating_clock"
        const val NOTIFICATION_ID = 1001
        const val ACTION_UPDATE_STYLE = "com.shimu.rainbowclock.UPDATE_FLOATING"
    }
}
`;

  const alarmSchedulerKt = `package ${pkg}

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import java.util.Calendar

object AlarmScheduler {
    fun schedule(context: Context, alarm: AlarmEntry) {
        if (!alarm.enabled) {
            cancel(context, alarm.id)
            return
        }
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            putExtra("ALARM_ID", alarm.id)
            putExtra("ALARM_LABEL", alarm.label)
            putExtra("ALARM_SOUND", alarm.soundKey)
        }
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            alarm.id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val cal = Calendar.getInstance(BengaliTimeFormatter.DHAKA_TZ).apply {
            set(Calendar.HOUR_OF_DAY, alarm.hour)
            set(Calendar.MINUTE, alarm.minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) {
                add(Calendar.DAY_OF_MONTH, 1)
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, pendingIntent)
        } else {
            alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, pendingIntent)
        }
    }

    fun cancel(context: Context, alarmId: Int) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, AlarmReceiver::class.java)
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            alarmId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.cancel(pendingIntent)
    }

    fun rescheduleAll(context: Context) {
        val prefs = ClockPreferences(context)
        prefs.loadAlarms().filter { it.enabled }.forEach { schedule(context, it) }
    }
}
`;

  const alarmReceiverKt = `package ${pkg}

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra("ALARM_ID", 0)
        val label = intent.getStringExtra("ALARM_LABEL") ?: "Shimu Alarm"
        val sound = intent.getStringExtra("ALARM_SOUND") ?: "classic_bell"

        val ringIntent = Intent(context, AlarmRingingActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("ALARM_ID", id)
            putExtra("ALARM_LABEL", label)
            putExtra("ALARM_SOUND", sound)
        }
        val fullScreenPending = PendingIntent.getActivity(
            context, id, ringIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel = NotificationChannel("shimu_alarms", "Shimu Alarms", NotificationManager.IMPORTANCE_HIGH)
        nm.createNotificationChannel(channel)

        val notification = NotificationCompat.Builder(context, "shimu_alarms")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("এখনই শুরু করো! Shimu")
            .setContentText(label)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setFullScreenIntent(fullScreenPending, true)
            .setAutoCancel(true)
            .build()

        nm.notify(2000 + id, notification)
        context.startActivity(ringIntent)
    }
}
`;

  const alarmRingingActivityKt = `package ${pkg}

import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class AlarmRingingActivity : AppCompatActivity() {
    private var ringtone: Ringtone? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_alarm_ringing)

        val label = intent.getStringExtra("ALARM_LABEL") ?: "Shimu Alarm"
        findViewById<TextView>(R.id.tvAlarmLabel).text = label

        val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        ringtone = RingtoneManager.getRingtone(this, uri)?.apply {
            audioAttributes = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            play()
        }

        findViewById<Button>(R.id.btnStopAlarm).setOnClickListener {
            ringtone?.stop()
            finish()
        }
    }

    override fun onDestroy() {
        ringtone?.stop()
        super.onDestroy()
    }
}
`;

  const bootReceiverKt = `package ${pkg}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            AlarmScheduler.rescheduleAll(context)
        }
    }
}
`;

  const bengaliSpeechHelperKt = `package ${pkg}

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

class BengaliSpeechHelper(context: Context) : TextToSpeech.OnInitListener {
    private var tts: TextToSpeech? = null
    private var ready = false

    init {
        tts = TextToSpeech(context.applicationContext, this)
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            val res = tts?.setLanguage(Locale("bn", "BD"))
            ready = res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED
        }
    }

    fun shouldAnnounce(
        time: DhakaTime,
        intervalMinutes: Int,
        startHour: Int,
        endHour: Int,
        customTimes: List<Pair<Int, Int>> = emptyList()
    ): Boolean {
        if (time.second != 0) return false
        if (customTimes.any { it.first == time.hour24 && it.second == time.minute }) return true
        if (intervalMinutes <= 0) return false
        val inWindow = when {
            startHour == endHour -> true
            startHour < endHour -> time.hour24 in startHour..endHour
            else -> time.hour24 >= startHour || time.hour24 <= endHour
        }
        val totalMinutes = time.hour24 * 60 + time.minute
        return inWindow && totalMinutes % intervalMinutes == 0
    }

    fun speakCurrentDhakaTime(
        time: DhakaTime = BengaliTimeFormatter.now(),
        includeDate: Boolean = true
    ) {
        if (!ready) return
        val hourWord = when (time.hour12) {
            1 -> "একটা"; 2 -> "দুইটা"; 3 -> "তিনটা"; 4 -> "চারটা"
            5 -> "পাঁচটা"; 6 -> "ছয়টা"; 7 -> "সাতটা"; 8 -> "আটটা"
            9 -> "নয়টা"; 10 -> "দশটা"; 11 -> "এগারোটা"; else -> "বারোটা"
        }
        val minText = if (time.minute == 0) "বাজে" else "\${BengaliTimeFormatter.toBengaliDigits(time.minute)} মিনিট"
        val base = "এখন \${time.periodBengali()} $hourWord $minText।"
        val phrase = if (includeDate) "$base আজ \${time.formattedBanglaCalendarDate()}।" else base
        tts?.speak(phrase, TextToSpeech.QUEUE_FLUSH, null, "shimu_time_\${System.currentTimeMillis()}")
    }

    fun release() {
        tts?.stop()
        tts?.shutdown()
        tts = null
    }
}
`;

  const prayerTimesCalculatorKt = `package ${pkg}

import kotlin.math.*

data class PrayerSchedule(
    val fajr: String,
    val sunrise: String,
    val dhuhr: String,
    val asr: String,
    val maghrib: String,
    val isha: String,
    val qiblaBearingDeg: Double
)

/**
 * Offline Islamic Foundation Bangladesh / Karachi prayer time calculator (Hanafi Asr).
 * Defaults to Dhaka (23.8103° N, 90.4125° E, UTC+6).
 */
object PrayerTimesCalculator {
    private const val KAABA_LAT = 21.4225
    private const val KAABA_LON = 39.8262

    fun calculateQiblaBearing(latDeg: Double = 23.8103, lonDeg: Double = 90.4125): Double {
        val lat = Math.toRadians(latDeg)
        val kLat = Math.toRadians(KAABA_LAT)
        val dLon = Math.toRadians(KAABA_LON - lonDeg)
        val y = sin(dLon)
        val x = cos(lat) * tan(kLat) - sin(lat) * cos(dLon)
        return (Math.toDegrees(atan2(y, x)) + 360.0) % 360.0
    }

    fun calculate(
        year: Int,
        month: Int,
        day: Int,
        latDeg: Double = 23.8103,
        lonDeg: Double = 90.4125,
        tzHours: Double = 6.0
    ): PrayerSchedule {
        val jd = julianDay(year, month, day)
        val d = jd - 2451545.0
        val g = fixAngle(357.529 + 0.98560028 * d)
        val q = fixAngle(280.459 + 0.98564736 * d)
        val l = fixAngle(q + 1.915 * sin(Math.toRadians(g)) + 0.020 * sin(Math.toRadians(2 * g)))
        val e = 23.439 - 0.00000036 * d
        val ra = Math.toDegrees(atan2(cos(Math.toRadians(e)) * sin(Math.toRadians(l)), cos(Math.toRadians(l)))) / 15.0
        val eqt = q / 15.0 - fixHour(ra)
        val decl = Math.toDegrees(asin(sin(Math.toRadians(e)) * sin(Math.toRadians(l))))

        val dhuhr = fixHour(12.0 + tzHours - lonDeg / 15.0 - eqt)
        val sunrise = dhuhr - hourAngle(-0.833, latDeg, decl)
        val sunset = dhuhr + hourAngle(-0.833, latDeg, decl)
        val fajr = dhuhr - hourAngle(-18.0, latDeg, decl)
        val isha = dhuhr + hourAngle(-18.0, latDeg, decl)
        val asrAlt = Math.toDegrees(atan(1.0 / (2.0 + tan(Math.toRadians(abs(latDeg - decl))))))
        val asr = dhuhr + hourAngle(asrAlt, latDeg, decl)

        return PrayerSchedule(
            fajr = format12HourBn(fajr),
            sunrise = format12HourBn(sunrise),
            dhuhr = format12HourBn(dhuhr),
            asr = format12HourBn(asr),
            maghrib = format12HourBn(sunset),
            isha = format12HourBn(isha),
            qiblaBearingDeg = calculateQiblaBearing(latDeg, lonDeg)
        )
    }

    fun currentAndNextLabels(time: DhakaTime = BengaliTimeFormatter.now(), latDeg: Double = 23.8103, lonDeg: Double = 90.4125, tzHours: Double = 6.0): Pair<String, String> {
        val jd = julianDay(time.year, time.monthIndex + 1, time.dayOfMonth)
        val d = jd - 2451545.0
        val g = fixAngle(357.529 + 0.98560028 * d)
        val q = fixAngle(280.459 + 0.98564736 * d)
        val l = fixAngle(q + 1.915 * sin(Math.toRadians(g)) + 0.020 * sin(Math.toRadians(2 * g)))
        val e = 23.439 - 0.00000036 * d
        val ra = Math.toDegrees(atan2(cos(Math.toRadians(e)) * sin(Math.toRadians(l)), cos(Math.toRadians(l)))) / 15.0
        val eqt = q / 15.0 - fixHour(ra)
        val decl = Math.toDegrees(asin(sin(Math.toRadians(e)) * sin(Math.toRadians(l))))
        val dhuhr = fixHour(12.0 + tzHours - lonDeg / 15.0 - eqt)
        val sunset = dhuhr + hourAngle(-0.833, latDeg, decl)
        val fajr = dhuhr - hourAngle(-18.0, latDeg, decl)
        val isha = dhuhr + hourAngle(-18.0, latDeg, decl)
        val asrAlt = Math.toDegrees(atan(1.0 / (2.0 + tan(Math.toRadians(abs(latDeg - decl))))))
        val asr = dhuhr + hourAngle(asrAlt, latDeg, decl)
        val sunrise = dhuhr - hourAngle(-0.833, latDeg, decl)
        val sunriseMin = ((fixHour(sunrise) * 60).roundToInt() % 1440 + 1440) % 1440
        val entries = listOf(
            Pair("ফজর", (fixHour(fajr) * 60).roundToInt() % 1440),
            Pair("যোহর", (fixHour(dhuhr) * 60).roundToInt() % 1440),
            Pair("আসর", (fixHour(asr) * 60).roundToInt() % 1440),
            Pair("মাগরিব", (fixHour(sunset) * 60).roundToInt() % 1440),
            Pair("এশা", (fixHour(isha) * 60).roundToInt() % 1440)
        )
        val nowSec = time.hour24 * 3600 + time.minute * 60 + time.second
        var curr = entries.last()
        var next = entries.first()
        var remSec = 0
        var matched = false
        for (i in entries.indices) {
            val eSec = entries[i].second * 60
            if (nowSec < eSec) {
                next = entries[i]
                curr = if (i == 0) entries.last() else entries[i - 1]
                remSec = eSec - nowSec
                matched = true
                break
            }
        }
        if (!matched) {
            curr = entries.last()
            next = entries.first()
            remSec = 86400 - nowSec + next.second * 60
        }
        val endMin = if (curr.first == "ফজর") sunriseMin else next.second
        val formatShortBn: (Int) -> String = { totalMin ->
            val mNorm = ((totalMin % 1440) + 1440) % 1440
            val h24 = mNorm / 60
            val h12 = if (h24 % 12 == 0) 12 else h24 % 12
            val min = mNorm % 60
            BengaliTimeFormatter.toBengaliDigits("%02d:%02d".format(h12, min))
        }
        return Pair(
            "এখন \${curr.first} চলছে: \${formatShortBn(curr.second)}–\${formatShortBn(endMin)}",
            "পরবর্তী \${next.first} শুরু হতে \${formatDurationBn(remSec)} বাকি"
        )
    }

    private fun formatDurationBn(totalSec: Int): String {
        val safe = totalSec.coerceAtLeast(0)
        val h = safe / 3600
        val m = (safe % 3600) / 60
        val s = safe % 60
        val raw = if (h > 0) "%02d:%02d:%02d".format(h, m, s) else "%02d:%02d".format(m, s)
        return BengaliTimeFormatter.toBengaliDigits(raw)
    }

    private fun hourAngle(altitudeDeg: Double, latDeg: Double, declDeg: Double): Double {
        val latR = Math.toRadians(latDeg)
        val declR = Math.toRadians(declDeg)
        val cosH = (sin(Math.toRadians(altitudeDeg)) - sin(latR) * sin(declR)) / (cos(latR) * cos(declR))
        return Math.toDegrees(acos(cosH.coerceIn(-1.0, 1.0))) / 15.0
    }

    private fun julianDay(y: Int, m: Int, d: Int): Double {
        var yr = y
        var mo = m
        if (mo <= 2) { yr -= 1; mo += 12 }
        val a = floor(yr / 100.0)
        val b = 2 - a + floor(a / 4.0)
        return floor(365.25 * (yr + 4716)) + floor(30.6001 * (mo + 1)) + d + b - 1524.5
    }

    private fun fixAngle(a: Double) = ((a % 360.0) + 360.0) % 360.0
    private fun fixHour(h: Double) = ((h % 24.0) + 24.0) % 24.0

    private fun format12HourBn(hours: Double): String {
        val totalMin = (fixHour(hours) * 60.0).roundToInt() % 1440
        val h24 = totalMin / 60
        val m = totalMin % 60
        val h12 = if (h24 % 12 == 0) 12 else h24 % 12
        val period = when (h24) {
            in 4..5 -> "ভোর"; in 6..11 -> "সকাল"; in 12..14 -> "দুপুর"
            in 15..17 -> "বিকাল"; in 18..19 -> "সন্ধ্যা"; else -> "রাত"
        }
        return "$period \${BengaliTimeFormatter.toBengaliDigits(h12.toString().padStart(2, '0'))}:\${BengaliTimeFormatter.toBengaliDigits(m.toString().padStart(2, '0'))}"
    }
}
`;

  const compassHelperKt = `package ${pkg}

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager

class CompassHelper(
    context: Context,
    private val onHeadingChanged: (headingDeg: Float) -> Unit
) : SensorEventListener {
    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val magnetometer = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)
    private val gravity = FloatArray(3)
    private val geomagnetic = FloatArray(3)
    private val rotation = FloatArray(9)
    private val orientation = FloatArray(3)

    fun start() {
        accelerometer?.let { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
        magnetometer?.let { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
    }

    fun stop() {
        sensorManager.unregisterListener(this)
    }

    override fun onSensorChanged(event: SensorEvent) {
        when (event.sensor.type) {
            Sensor.TYPE_ACCELEROMETER -> System.arraycopy(event.values, 0, gravity, 0, 3)
            Sensor.TYPE_MAGNETIC_FIELD -> System.arraycopy(event.values, 0, geomagnetic, 0, 3)
        }
        if (SensorManager.getRotationMatrix(rotation, null, gravity, geomagnetic)) {
            SensorManager.getOrientation(rotation, orientation)
            val deg = ((Math.toDegrees(orientation[0].toDouble()) + 360.0) % 360.0).toFloat()
            onHeadingChanged(deg)
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
`;

  const mainActivityKt = `package ${pkg}

import android.Manifest
import android.app.TimePickerDialog
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.Switch
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private lateinit var prefs: ClockPreferences
    private lateinit var clockView: ShimuClockView
    private lateinit var compassHelper: CompassHelper
    private val uiHandler = android.os.Handler(android.os.Looper.getMainLooper())
    private val topClockTicker = object : Runnable {
        override fun run() {
            val now = BengaliTimeFormatter.now()
            findViewById<android.widget.TextView>(R.id.tvTopClockBn).text =
                "\${now.periodBengali()} \${now.formattedTimeBengali()}"
            val (currPrayer, nextPrayer) = PrayerTimesCalculator.currentAndNextLabels(now)
            clockView.hijriDateLabel = now.formattedHijriDateBengali()
            clockView.currentPrayerLabel = currPrayer
            clockView.nextPrayerLabel = nextPrayer
            clockView.qiblaBearingDeg = PrayerTimesCalculator.calculateQiblaBearing().toFloat()
            uiHandler.postDelayed(this, 1000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        prefs = ClockPreferences(this)
        clockView = findViewById(R.id.shimuClockView)
        clockView.config = prefs.loadConfig()
        compassHelper = CompassHelper(this) { heading ->
            clockView.compassHeadingDeg = heading
        }
        uiHandler.post(topClockTicker)

        requestNotificationPermissionIfNeeded()

        findViewById<Button>(R.id.btnSetWallpaper).setOnClickListener {
            val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
                putExtra(
                    WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                    ComponentName(this@MainActivity, ShimuClockWallpaperService::class.java)
                )
            }
            startActivity(intent)
        }

        findViewById<Button>(R.id.btnSetLockSnapshot).setOnClickListener {
            val wm = WallpaperManager.getInstance(this)
            val bitmap = android.graphics.Bitmap.createBitmap(1080, 1920, android.graphics.Bitmap.Config.ARGB_8888)
            val canvas = android.graphics.Canvas(bitmap)
            canvas.drawColor(android.graphics.Color.parseColor("#050508"))
            val cv = ShimuClockView(this).apply { config = prefs.loadConfig() }
            cv.measure(
                android.view.View.MeasureSpec.makeMeasureSpec(760, android.view.View.MeasureSpec.EXACTLY),
                android.view.View.MeasureSpec.makeMeasureSpec(760, android.view.View.MeasureSpec.EXACTLY)
            )
            cv.layout(0, 0, 760, 760)
            canvas.save()
            canvas.translate(160f, 260f)
            cv.draw(canvas)
            canvas.restore()

            val sw = SandWatch4DView(this).apply { config = prefs.loadConfig() }
            sw.measure(
                android.view.View.MeasureSpec.makeMeasureSpec(360, android.view.View.MeasureSpec.EXACTLY),
                android.view.View.MeasureSpec.makeMeasureSpec(480, android.view.View.MeasureSpec.EXACTLY)
            )
            sw.layout(0, 0, 360, 480)
            canvas.save()
            canvas.translate(360f, 1120f)
            sw.draw(canvas)
            canvas.restore()

            wm.setBitmap(bitmap, null, true, WallpaperManager.FLAG_LOCK)
            Toast.makeText(this, "Lock screen wallpaper updated", Toast.LENGTH_SHORT).show()
        }

        findViewById<Switch>(R.id.switchFloating).setOnCheckedChangeListener { _, isChecked ->
            if (isChecked) {
                if (!Settings.canDrawOverlays(this)) {
                    val overlayIntent = Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                    startActivity(overlayIntent)
                    Toast.makeText(this, "Grant overlay permission, then toggle again", Toast.LENGTH_LONG).show()
                    return@setOnCheckedChangeListener
                }
                ContextCompat.startForegroundService(this, Intent(this, FloatingClockService::class.java))
            } else {
                stopService(Intent(this, FloatingClockService::class.java))
            }
        }

        findViewById<Button>(R.id.btnAddAlarm).setOnClickListener {
            val now = BengaliTimeFormatter.now()
            TimePickerDialog(this, { _, hour, minute ->
                val list = prefs.loadAlarms()
                val nextId = (list.maxOfOrNull { it.id } ?: 0) + 1
                val entry = AlarmEntry(nextId, hour, minute, "Shimu Alarm", true, "classic_bell")
                list.add(entry)
                prefs.saveAlarms(list)
                AlarmScheduler.schedule(this, entry)
                val h12 = if (hour % 12 == 0) 12 else hour % 12
                val ampm = if (hour >= 12) "PM" else "AM"
                Toast.makeText(this, "Alarm set for %02d:%02d %s".format(h12, minute, ampm), Toast.LENGTH_SHORT).show()
            }, now.hour24, now.minute, false).show()
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
            ) {
                ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 101)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        compassHelper.start()
    }

    override fun onPause() {
        compassHelper.stop()
        super.onPause()
    }

    override fun onDestroy() {
        compassHelper.stop()
        uiHandler.removeCallbacks(topClockTicker)
        super.onDestroy()
    }
}
`;

  const activityMainXml = `<?xml version="1.0" encoding="utf-8"?>
<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#09090B"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_horizontal"
        android:orientation="vertical"
        android:padding="24dp">

        <TextView
            android:id="@+id/tvTopClockBn"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="সকাল ১২:০০:০০"
            android:textColor="#F4F4F6"
            android:textSize="22sp"
            android:textStyle="bold" />

        <${pkg}.ShimuClockView
            android:id="@+id/shimuClockView"
            android:layout_width="280dp"
            android:layout_height="280dp"
            android:layout_marginTop="12dp" />

        <${pkg}.SandWatch4DView
            android:id="@+id/sandWatch4DView"
            android:layout_width="180dp"
            android:layout_height="240dp"
            android:layout_marginTop="12dp" />

        <Button
            android:id="@+id/btnSetWallpaper"
            android:layout_width="match_parent"
            android:layout_height="52dp"
            android:layout_marginTop="20dp"
            android:text="Set Live Wallpaper (Home &amp; Lock)"
            android:textAllCaps="false" />

        <Button
            android:id="@+id/btnSetLockSnapshot"
            android:layout_width="match_parent"
            android:layout_height="52dp"
            android:layout_marginTop="10dp"
            android:text="Apply Lock Screen Wallpaper"
            android:textAllCaps="false" />

        <Button
            android:id="@+id/btnAddAlarm"
            android:layout_width="match_parent"
            android:layout_height="52dp"
            android:layout_marginTop="12dp"
            android:text="Add Alarm (Asia/Dhaka)"
            android:textAllCaps="false" />

        <Switch
            android:id="@+id/switchFloating"
            android:layout_width="match_parent"
            android:layout_height="52dp"
            android:layout_marginTop="12dp"
            android:text="Enable Floating Overlay Clock"
            android:textColor="#F4F4F6" />
    </LinearLayout>
</ScrollView>
`;

  const activityAlarmRingingXml = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#09090B"
    android:gravity="center"
    android:orientation="vertical"
    android:padding="32dp">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="এখনই শুরু করো! Shimu"
        android:textColor="#F4F4F6"
        android:textSize="26sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/tvAlarmLabel"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:textColor="#A1A1AA"
        android:textSize="18sp" />

    <Button
        android:id="@+id/btnStopAlarm"
        android:layout_width="220dp"
        android:layout_height="56dp"
        android:layout_marginTop="36dp"
        android:backgroundTint="#EF4444"
        android:text="Stop Alarm"
        android:textAllCaps="false"
        android:textColor="#FFFFFF" />
</LinearLayout>
`;

  const stringsXml = `<resources>
    <string name="app_name">${escapeXml('Shimu Rainbow Clock')}</string>
    <string name="wallpaper_label">${escapeXml('Shimu Rainbow Clock Live Wallpaper')}</string>
    <string name="wallpaper_description">${escapeXml('Real-time circular analog clock in Bangladesh local time (Asia/Dhaka) with red countdown ring and rainbow text.')}</string>
</resources>
`;

  const themesXml = `<resources>
    <style name="Theme.ShimuRainbowClock" parent="Theme.Material3.Dark.NoActionBar">
        <item name="android:windowBackground">#09090B</item>
        <item name="android:statusBarColor">#09090B</item>
        <item name="android:navigationBarColor">#09090B</item>
    </style>
</resources>
`;

  const wallpaperXml = `<?xml version="1.0" encoding="utf-8"?>
<wallpaper xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/wallpaper_description"
    android:thumbnail="@mipmap/ic_launcher" />
`;

  const icLauncherBgXml = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#09090B"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`;

  const icLauncherFgXml = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#111218"
        android:strokeColor="#3F4252"
        android:strokeWidth="2.5"
        android:pathData="M54,24 A30,30 0 1,0 54,84 A30,30 0 1,0 54,24z" />
    <path
        android:fillColor="#00000000"
        android:strokeColor="#EF4444"
        android:strokeWidth="2.8"
        android:strokeLineCap="round"
        android:pathData="M54,28 A26,26 0 1,1 32,68" />
    <path
        android:strokeColor="#F4F4F6"
        android:strokeWidth="2.8"
        android:strokeLineCap="round"
        android:pathData="M54,54 L44,44" />
    <path
        android:strokeColor="#E4E4E7"
        android:strokeWidth="2.0"
        android:strokeLineCap="round"
        android:pathData="M54,54 L66,40" />
    <path
        android:strokeColor="#EF4444"
        android:strokeWidth="1.2"
        android:strokeLineCap="round"
        android:pathData="M54,54 L47,70" />
    <path
        android:fillColor="#F4F4F6"
        android:pathData="M54,51 A3,3 0 1,0 54,57 A3,3 0 1,0 54,51z" />
</vector>
`;

  const icLauncherAnyDpiXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`;

  const githubWorkflowYml = `name: Build Shimu Rainbow Clock Debug APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Build Real Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Copy and Verify APK (> 1 MB)
        run: |
          mkdir -p .build-outputs APK_DOWNLOAD
          cp app/build/outputs/apk/debug/app-debug.apk .build-outputs/app-debug.apk
          cp app/build/outputs/apk/debug/app-debug.apk APK_DOWNLOAD/app-debug.apk
          SIZE=$(stat -c%s "APK_DOWNLOAD/app-debug.apk")
          echo "Generated APK size: $SIZE bytes"
          test "$SIZE" -gt 1048576

      - name: Upload Debug APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ShimuRainbowClock-debug-apk
          path: |
            APK_DOWNLOAD/app-debug.apk
            .build-outputs/app-debug.apk
`;

  const readmeMd = `# Shimu Rainbow Clock (Native Android Studio Kotlin Project)

Complete native Android project built for **Android 8.0 (API 26) and newer**.

## Features Included
- Real-time circular analog clock synchronized to **Asia/Dhaka** (Bangladesh Local Time)
- Bengali numerals (\`০–৯\`), Bengali weekday, date, and month
- Step-by-step ticking second hand
- Red circular countdown ring decreasing **clockwise** from 60s → 0s and resetting each minute
- Animated 7-color rainbow text **"এখনই শুরু করো! Shimu"** with sparkling glow particles
- **Live Wallpaper Service** (\`ShimuClockWallpaperService\`) for home & lock screen
- **Floating Overlay Clock Service** (\`FloatingClockService\`) identical to the main clock with drag-to-move, resize, opacity, and \`SYSTEM_ALERT_WINDOW\` permission flow
- **Bengali Speaking Clock** (\`BengaliSpeechHelper\`) using Android \`TextToSpeech\` (\`bn-BD\`)
- **Live East-West & Qibla Compass** (\`CompassHelper\`) using accelerometer + magnetometer sensors
- **Automatic Prayer Times** (\`PrayerTimesCalculator\`) using Islamic Foundation Bangladesh / Hanafi calculation for Asia/Dhaka
- **Alarm System** (\`AlarmManager.setExactAndAllowWhileIdle\`, \`AlarmReceiver\`, \`BootReceiver\`, \`AlarmRingingActivity\`)
- **Persistent Settings** (\`ClockPreferences\` pre-loaded with your exact customized theme from the web preview!)

## How to Build the Real Installable Debug APK

### Option A: Android Studio (Recommended)
1. Extract this ZIP folder.
2. Open **Android Studio** → **Open** → select the extracted \`ShimuRainbowClock\` folder.
3. Let Gradle sync automatically.
4. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Your installable APK will be saved at:
   \`app/build/outputs/apk/debug/app-debug.apk\`
   Copy it to \`.build-outputs/app-debug.apk\` and \`APK_DOWNLOAD/app-debug.apk\`.

### Option B: Automatic Cloud Build (No Android Studio Needed)
1. Push this extracted folder to a new GitHub repository.
2. Open the **Actions** tab on GitHub.
3. The included workflow (\`.github/workflows/build-apk.yml\`) compiles the real Debug APK (\`gradle assembleDebug\`), copies it to \`.build-outputs/app-debug.apk\` and \`APK_DOWNLOAD/app-debug.apk\`, verifies it is **> 1 MB**, and uploads **ShimuRainbowClock-debug-apk** for direct download.

### Installing the APK on Android
1. Copy \`app-debug.apk\` to your Android phone.
2. Tap the file and allow **Install unknown apps** when prompted.
3. Open **Shimu Rainbow Clock**, grant notification and overlay permissions if you enable alarms or the floating clock.
`;

  return [
    { path: `${pkgPath}/MainActivity.kt`, language: 'kotlin', category: 'kotlin', content: mainActivityKt },
    { path: `${pkgPath}/ShimuClockView.kt`, language: 'kotlin', category: 'kotlin', content: shimuClockViewKt },
    { path: `${pkgPath}/SandWatch4DView.kt`, language: 'kotlin', category: 'kotlin', content: sandWatchViewKt },
    { path: `${pkgPath}/ShimuClockWallpaperService.kt`, language: 'kotlin', category: 'kotlin', content: wallpaperServiceKt },
    { path: `${pkgPath}/FloatingClockService.kt`, language: 'kotlin', category: 'kotlin', content: floatingServiceKt },
    { path: `${pkgPath}/BengaliTimeFormatter.kt`, language: 'kotlin', category: 'kotlin', content: bengaliTimeFormatterKt },
    { path: `${pkgPath}/ClockPreferences.kt`, language: 'kotlin', category: 'kotlin', content: clockPreferencesKt },
    { path: `${pkgPath}/AlarmScheduler.kt`, language: 'kotlin', category: 'kotlin', content: alarmSchedulerKt },
    { path: `${pkgPath}/AlarmReceiver.kt`, language: 'kotlin', category: 'kotlin', content: alarmReceiverKt },
    { path: `${pkgPath}/AlarmRingingActivity.kt`, language: 'kotlin', category: 'kotlin', content: alarmRingingActivityKt },
    { path: `${pkgPath}/BootReceiver.kt`, language: 'kotlin', category: 'kotlin', content: bootReceiverKt },
    { path: `${pkgPath}/BengaliSpeechHelper.kt`, language: 'kotlin', category: 'kotlin', content: bengaliSpeechHelperKt },
    { path: `${pkgPath}/PrayerTimesCalculator.kt`, language: 'kotlin', category: 'kotlin', content: prayerTimesCalculatorKt },
    { path: `${pkgPath}/CompassHelper.kt`, language: 'kotlin', category: 'kotlin', content: compassHelperKt },
    { path: 'app/src/main/AndroidManifest.xml', language: 'xml', category: 'resources', content: androidManifest },
    { path: 'app/src/main/res/layout/activity_main.xml', language: 'xml', category: 'resources', content: activityMainXml },
    { path: 'app/src/main/res/layout/activity_alarm_ringing.xml', language: 'xml', category: 'resources', content: activityAlarmRingingXml },
    { path: 'app/src/main/res/values/strings.xml', language: 'xml', category: 'resources', content: stringsXml },
    { path: 'app/src/main/res/values/themes.xml', language: 'xml', category: 'resources', content: themesXml },
    { path: 'app/src/main/res/xml/shimu_wallpaper.xml', language: 'xml', category: 'resources', content: wallpaperXml },
    { path: 'app/src/main/res/drawable/ic_launcher_background.xml', language: 'xml', category: 'resources', content: icLauncherBgXml },
    { path: 'app/src/main/res/drawable/ic_launcher_foreground.xml', language: 'xml', category: 'resources', content: icLauncherFgXml },
    { path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', language: 'xml', category: 'resources', content: icLauncherAnyDpiXml },
    { path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml', language: 'xml', category: 'resources', content: icLauncherAnyDpiXml },
    { path: 'settings.gradle.kts', language: 'gradle', category: 'build', content: settingsGradle },
    { path: 'build.gradle.kts', language: 'gradle', category: 'build', content: rootBuildGradle },
    { path: 'gradle.properties', language: 'properties', category: 'build', content: gradleProperties },
    { path: 'app/build.gradle.kts', language: 'gradle', category: 'build', content: appBuildGradle },
    { path: '.github/workflows/build-apk.yml', language: 'yaml', category: 'build', content: githubWorkflowYml },
    { path: 'README.md', language: 'markdown', category: 'docs', content: readmeMd },
  ];
}

export async function downloadAndroidProjectZip(
  settings: ClockSettings,
  alarms: AlarmItem[]
): Promise<number> {
  const files = generateAndroidProjectFiles(settings, alarms);
  const zip = new JSZip();
  const rootFolder = zip.folder('ShimuRainbowClock');
  if (!rootFolder) throw new Error('Unable to create zip archive');

  for (const file of files) {
    rootFolder.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'ShimuRainbowClock-AndroidStudio-Project.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return files.length;
}
