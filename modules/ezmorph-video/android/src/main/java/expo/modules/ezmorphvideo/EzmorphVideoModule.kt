package expo.modules.ezmorphvideo

import android.content.ContentValues
import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File

/** What the screen asks for. All sizes are the finished, shown size (rotation already applied). */
class TransformOptions : Record {
  @Field val width: Int = 0
  @Field val height: Int = 0

  /** "cover" (fill the frame, cropping), "contain" (whole video, black bars) or "fill" (stretch). */
  @Field val fit: String = "cover"

  /** Video bitrate in bits per second. */
  @Field val bitrate: Int = 0
  @Field val keepSound: Boolean = true

  /** Seconds. Both 0 means the whole video. */
  @Field val trimStart: Double = 0.0
  @Field val trimEnd: Double = 0.0
}

/**
 * Video resizing on Android with Media3 Transformer: reads the video, draws every frame at the new size, trims it,
 * and writes an H.264 MP4 into the app's cache. Everything happens on the phone; nothing is uploaded.
 */
@OptIn(UnstableApi::class)
class EzmorphVideoModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  // Transformer must be used from one thread with a Looper. The main thread is the simplest.
  private val main = Handler(Looper.getMainLooper())
  private var transformer: Transformer? = null
  private var pending: Promise? = null
  private var outputFile: File? = null
  private var ticker: Runnable? = null

  override fun definition() = ModuleDefinition {
    Name("EzmorphVideo")

    Events("onProgress")

    // Size, length and whether there is sound. Width and height are as shown (rotation applied).
    AsyncFunction("probe") { uri: String ->
      val retriever = MediaMetadataRetriever()
      try {
        retriever.setDataSource(context, Uri.parse(uri))
        fun meta(key: Int) = retriever.extractMetadata(key)
        var width = meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
        var height = meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
        val rotation = meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
        if (rotation == 90 || rotation == 270) {
          val t = width
          width = height
          height = t
        }
        val durationMs = meta(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        val hasAudio = meta(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) == "yes"
        if (width <= 0 || height <= 0) throw CodedException("ERR_NO_VIDEO", "There is no picture in that file.", null)
        mapOf("width" to width, "height" to height, "durationMs" to durationMs, "hasAudio" to hasAudio)
      } catch (e: CodedException) {
        throw e
      } catch (e: Exception) {
        throw CodedException("ERR_UNREADABLE", "That video couldn't be opened.", e)
      } finally {
        retriever.release()
      }
    }

    // Starts the work and answers when the file is written. Progress goes out as "onProgress" events (0 to 1).
    AsyncFunction("transform") { uri: String, options: TransformOptions, promise: Promise ->
      main.post { startTransform(uri, options, promise) }
    }

    // Stops the work. The pending transform answers with ERR_CANCELED.
    Function("cancel") {
      main.post { cancelTransform() }
    }

    // Copies a finished video into Movies/EZMorph. Android 10 and later need no permission for this.
    AsyncFunction("saveToMovies") { path: String, name: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        throw CodedException("ERR_UNSUPPORTED", "Saving to Movies needs Android 10 or later.", null)
      }
      val source = File(path.removePrefix("file://"))
      if (!source.exists()) throw CodedException("ERR_NO_FILE", "The video file is gone.", null)
      val resolver = context.contentResolver
      val values = ContentValues().apply {
        put(MediaStore.Video.Media.DISPLAY_NAME, name)
        put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
        put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/EZMorph")
        put(MediaStore.Video.Media.IS_PENDING, 1)
      }
      val target = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
        ?: throw CodedException("ERR_SAVE", "The video couldn't be saved.", null)
      try {
        resolver.openOutputStream(target)?.use { out -> source.inputStream().use { it.copyTo(out) } }
          ?: throw CodedException("ERR_SAVE", "The video couldn't be saved.", null)
        values.clear()
        values.put(MediaStore.Video.Media.IS_PENDING, 0)
        resolver.update(target, values, null, null)
      } catch (e: Exception) {
        resolver.delete(target, null, null)
        throw if (e is CodedException) e else CodedException("ERR_SAVE", "The video couldn't be saved.", e)
      }
      "Movies/EZMorph"
    }

    OnDestroy {
      main.post { cancelTransform() }
    }
  }

  private fun startTransform(uri: String, options: TransformOptions, promise: Promise) {
    if (pending != null) {
      promise.reject(CodedException("ERR_BUSY", "A video is already being made.", null))
      return
    }
    try {
      val file = File(context.cacheDir, "ezmorph-video-${System.currentTimeMillis()}.mp4")
      outputFile = file

      val item = MediaItem.Builder().setUri(uri).apply {
        if (options.trimEnd > options.trimStart) {
          setClippingConfiguration(
            MediaItem.ClippingConfiguration.Builder()
              .setStartPositionMs((options.trimStart * 1000).toLong())
              .setEndPositionMs((options.trimEnd * 1000).toLong())
              .build()
          )
        }
      }.build()

      val layout = when (options.fit) {
        "contain" -> Presentation.LAYOUT_SCALE_TO_FIT
        "fill" -> Presentation.LAYOUT_STRETCH_TO_FIT
        else -> Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP
      }
      val edited = EditedMediaItem.Builder(item)
        .setRemoveAudio(!options.keepSound)
        .setEffects(Effects(emptyList(), listOf(Presentation.createForWidthAndHeight(options.width, options.height, layout))))
        .build()

      val encoder = DefaultEncoderFactory.Builder(context)
        .setRequestedVideoEncoderSettings(VideoEncoderSettings.Builder().setBitrate(options.bitrate).build())
        .build()

      val t = Transformer.Builder(context)
        .setVideoMimeType(MimeTypes.VIDEO_H264)
        .setAudioMimeType(MimeTypes.AUDIO_AAC)
        .setEncoderFactory(encoder)
        .addListener(object : Transformer.Listener {
          override fun onCompleted(composition: Composition, exportResult: ExportResult) {
            val done = pending
            stopTicker()
            transformer = null
            pending = null
            val bytes = file.length()
            if (bytes <= 0L) {
              file.delete()
              done?.reject(CodedException("ERR_EMPTY", "The video came out empty.", null))
              return
            }
            val w = if (exportResult.width > 0) exportResult.width else options.width
            val h = if (exportResult.height > 0) exportResult.height else options.height
            done?.resolve(mapOf("uri" to Uri.fromFile(file).toString(), "bytes" to bytes, "width" to w, "height" to h))
          }

          override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
            val done = pending
            stopTicker()
            transformer = null
            pending = null
            file.delete()
            done?.reject(CodedException("ERR_TRANSFORM", exportException.message ?: "The video couldn't be made.", exportException))
          }
        })
        .build()

      transformer = t
      pending = promise
      t.start(edited, file.absolutePath)
      startTicker(t)
    } catch (e: Exception) {
      stopTicker()
      transformer = null
      pending = null
      outputFile?.delete()
      promise.reject(CodedException("ERR_TRANSFORM", e.message ?: "The video couldn't be made.", e))
    }
  }

  private fun startTicker(t: Transformer) {
    val holder = ProgressHolder()
    val run = object : Runnable {
      override fun run() {
        if (transformer !== t) return
        if (t.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) {
          sendEvent("onProgress", mapOf("progress" to holder.progress / 100.0))
        }
        main.postDelayed(this, 250)
      }
    }
    ticker = run
    main.postDelayed(run, 250)
  }

  private fun stopTicker() {
    ticker?.let { main.removeCallbacks(it) }
    ticker = null
  }

  private fun cancelTransform() {
    val t = transformer ?: return
    val done = pending
    stopTicker()
    t.cancel()
    transformer = null
    pending = null
    outputFile?.delete()
    done?.reject(CodedException("ERR_CANCELED", "Stopped.", null))
  }
}
