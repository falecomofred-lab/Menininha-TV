package com.senior.minimaltvlauncher

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.SpannableString
import android.text.style.ForegroundColorSpan
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.min
import kotlin.random.Random

/** Home do Menininha TV, desenhada para tela de 10 pés e navegação por controle remoto. */
internal class MenininhaHomeScreen(
    context: Context,
    private val onExplore: () -> Unit,
    private val onNavigate: (String) -> Unit,
    private val onAppSelected: (String) -> Unit,
) : TelaBase(context, Mascotes.inicio(), CosmicBackdropView(context), escalaDaTela(context)) {
    private val density = resources.displayMetrics.density
    private val uiScale: Float by lazy { escalaDaTela(context) }
    private val serviceCards = mutableListOf<View>()
    private lateinit var homeTab: TextView

    init {

        val content = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(48), dp(18), dp(48), dp(16))
            clipChildren = false
            clipToPadding = false
        }
        area.addView(content, LayoutParams(-1, -1))
        content.addView(createHeader(), LinearLayout.LayoutParams(-1, dp(68)))
        content.addView(createHero(), LinearLayout.LayoutParams(-1, 0, 1f).apply {
            topMargin = dp(5)
            bottomMargin = dp(5)
        })
        content.addView(TextView(context).apply {
            text = "Seus aplicativos"
            textSize = sp(24)
            typeface = Fontes.medio(this)
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(2), 0, 0, 0)
        }, LinearLayout.LayoutParams(-1, dp(42)))
        content.addView(createServices(), LinearLayout.LayoutParams(-1, dp(132)))

        isFocusable = true
        isFocusableInTouchMode = true
        post { homeTab.requestFocus() }
    }

    fun focusFirstService() {
        serviceCards.firstOrNull()?.requestFocus()
    }

    private fun createHeader(): View {
        val header = LinearLayout(context).apply { gravity = Gravity.CENTER_VERTICAL; clipChildren = false }
        val brand = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            isFocusable = false
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        brand.addView(PlayMarkView(context), LinearLayout.LayoutParams(dp(42), dp(46)))
        val wordmark = TextView(context).apply {
            val label = SpannableString("Menininha TV")
            label.setSpan(ForegroundColorSpan(Color.WHITE), 0, 9, SpannableString.SPAN_EXCLUSIVE_EXCLUSIVE)
            label.setSpan(ForegroundColorSpan(CYAN), 10, 12, SpannableString.SPAN_EXCLUSIVE_EXCLUSIVE)
            text = label
            textSize = sp(25)
            typeface = Fontes.titulo(this)
            setPadding(dp(10), 0, 0, 0)
            contentDescription = "Menininha TV"
        }
        brand.addView(wordmark, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, -2))
        header.addView(brand, LinearLayout.LayoutParams(0, -1, 1f))

        val nav = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            clipChildren = false
        }
        listOf("Início", "Filmes", "Séries", "Infantil", "Apps", "Ajustes").forEach { label ->
            val selected = label == "Início"
            val tab = TextView(context).apply {
                text = label
                textSize = sp(17)
                typeface = Fontes.medio(this)
                setTextColor(if (selected) Color.WHITE else Tema.TEXTO_2)
                gravity = Gravity.CENTER
                isFocusable = true
                isFocusableInTouchMode = false
                isClickable = true
                contentDescription = "Abrir $label"
                background = tabBackground(selected, false)
                setPadding(dp(18), dp(9), dp(18), dp(9))
                onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
                    view.background = tabBackground(selected, focused)
                    view.animate().scaleX(if (focused) 1.045f else 1f).scaleY(if (focused) 1.045f else 1f).setDuration(140).start()
                    view.elevation = if (focused) dp(8).toFloat() else 0f
                }
                setOnClickListener { onNavigate(label) }
            }
            if (label == "Início") homeTab = tab
            nav.addView(tab, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(48)).apply {
                if (nav.childCount > 0) leftMargin = dp(4)
            })
        }
        header.addView(nav, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, -1))
        return header
    }

    private fun createHero(): View {
        val hero = FrameLayout(context).apply {
            clipChildren = false
            clipToPadding = false
            contentDescription = "Seu próximo play começa aqui. Entretenimento do seu jeito."
        }

        val copy = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), dp(12), dp(4), dp(12))
            clipChildren = false
        }
        copy.addView(TextView(context).apply {
            text = "Seu próximo play"
            textSize = sp(45)
            maxLines = 1
            typeface = Fontes.titulo(this)
            setTextColor(Color.WHITE)
            includeFontPadding = false
        }, LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT))
        copy.addView(GradientHeadline(context).apply {
            text = "começa aqui."
            textSize = sp(57)
            maxLines = 1
            typeface = Fontes.titulo(this)
            includeFontPadding = false
            setPadding(0, dp(2), 0, 0)
        }, LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT))
        copy.addView(TextView(context).apply {
            text = "Entretenimento do seu jeito"
            textSize = sp(23)
            setTextColor(Tema.TEXTO_2)
            setPadding(0, dp(10), 0, 0)
        }, LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT))

        val cta = TextView(context).apply {
            text = "▶   Assistir agora"
            textSize = sp(23)
            typeface = Fontes.titulo(this)
            setTextColor(Tema.TEXTO)
            gravity = Gravity.CENTER
            isFocusable = true
            isFocusableInTouchMode = false
            isClickable = true
            contentDescription = "Assistir agora. Abrir canais ao vivo."
            background = ctaBackground(false)
            setPadding(dp(24), dp(12), dp(26), dp(12))
            setOnClickListener { onExplore() }
            onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
                view.background = ctaBackground(focused)
                view.animate().scaleX(if (focused) 1.045f else 1f).scaleY(if (focused) 1.045f else 1f).setDuration(150).start()
                view.elevation = if (focused) dp(12).toFloat() else 0f
            }
        }
        copy.addView(cta, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(60)).apply { topMargin = dp(24) })

        hero.addView(copy, FrameLayout.LayoutParams((resources.displayMetrics.widthPixels * 0.59f).toInt(), -1, Gravity.LEFT or Gravity.CENTER_VERTICAL).apply {
            leftMargin = dp(4)
        })
        return hero
    }

    private fun createServices(): View {
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            clipChildren = false
            clipToPadding = false
        }
        listOf("YouTube", "Prime Video", "Globoplay", "Netflix").forEachIndexed { index, name ->
            val card = createServiceCard(name)
            serviceCards.add(card)
            row.addView(card, LinearLayout.LayoutParams(0, -1, 1f).apply {
                when (index) {
                    0 -> rightMargin = dp(10)
                    1 -> { leftMargin = dp(5); rightMargin = dp(5) }
                    else -> leftMargin = dp(5)
                }
            })
        }
        return row
    }

    private fun createServiceCard(name: String): View {
        val (base, edge) = when (name) {
            "YouTube" -> Color.rgb(18, 19, 31) to Color.rgb(230, 46, 64)
            "Prime Video" -> Color.rgb(13, 34, 55) to Color.rgb(37, 156, 238)
            "Globoplay" -> Color.rgb(34, 13, 39) to Color.rgb(239, 56, 143)
            else -> Color.rgb(24, 15, 28) to Color.rgb(215, 43, 70)
        }
        val card = FrameLayout(context).apply {
            isFocusable = true
            isFocusableInTouchMode = false
            isClickable = true
            contentDescription = "Abrir $name na TV"
            background = serviceBackground(base, edge, false)
            setOnClickListener { onAppSelected(name) }
            onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
                view.background = serviceBackground(base, edge, focused)
                view.animate().scaleX(if (focused) 1.035f else 1f).scaleY(if (focused) 1.035f else 1f).setDuration(140).start()
                view.elevation = if (focused) dp(12).toFloat() else dp(1).toFloat()
            }
        }
        val logo = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            clipChildren = false
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        when (name) {
            "YouTube" -> {
                val icon = FrameLayout(context).apply {
                    background = rounded(Color.rgb(245, 22, 35), dp(12))
                    addView(SolidPlayGlyph(context, Color.WHITE), FrameLayout.LayoutParams(dp(47), dp(42), Gravity.CENTER))
                }
                logo.addView(icon, LinearLayout.LayoutParams(dp(77), dp(56)).apply { rightMargin = dp(15) })
                logo.addView(TextView(context).apply {
                    text = "YouTube"
                    textSize = sp(32)
                    typeface = Fontes.medio(this)
                    setTextColor(Color.WHITE)
                })
            }
            "Prime Video" -> {
                val mark = LinearLayout(context).apply {
                    orientation = LinearLayout.VERTICAL
                    gravity = Gravity.CENTER
                }
                mark.addView(TextView(context).apply {
                    text = "prime video"
                    textSize = sp(34)
                    typeface = Fontes.titulo(this)
                    setTextColor(Color.WHITE)
                    includeFontPadding = false
                })
                mark.addView(PrimeArrowView(context), LinearLayout.LayoutParams(dp(210), dp(22)).apply { topMargin = dp(1) })
                logo.addView(mark)
            }
            "Globoplay" -> {
                logo.addView(TextView(context).apply {
                    text = "g"
                    textSize = sp(58)
                    typeface = Fontes.titulo(this)
                    setTextColor(Color.rgb(244, 45, 137))
                    includeFontPadding = false
                }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { rightMargin = dp(10) })
                logo.addView(TextView(context).apply {
                    text = "globoplay"
                    textSize = sp(29)
                    typeface = Fontes.medio(this)
                    setTextColor(Color.WHITE)
                })
            }
            else -> {
                logo.addView(TextView(context).apply {
                    text = "N"
                    textSize = sp(53)
                    typeface = Fontes.titulo(this)
                    setTextColor(Color.rgb(235, 14, 39))
                    includeFontPadding = false
                }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { rightMargin = dp(12) })
                logo.addView(TextView(context).apply {
                    text = "Netflix"
                    textSize = sp(32)
                    typeface = Fontes.medio(this)
                    setTextColor(Color.WHITE)
                })
            }
        }
        card.addView(logo, FrameLayout.LayoutParams(-1, -1, Gravity.CENTER))
        return card
    }

    private fun tabBackground(selected: Boolean, focused: Boolean) = GradientDrawable().apply {
        setColor(if (focused) 0x4438BDF8 else if (selected) 0x2238BDF8 else Color.TRANSPARENT)
        cornerRadius = dp(28).toFloat()
        setStroke(dp(if (focused || selected) 2 else 1), if (focused || selected) CYAN else Color.TRANSPARENT)
    }

    private fun ctaBackground(focused: Boolean) = GradientDrawable(
        GradientDrawable.Orientation.LEFT_RIGHT,
        intArrayOf(LIME, Tema.DESTAQUE),
    ).apply {
        cornerRadius = dp(34).toFloat()
        setStroke(dp(if (focused) 3 else 1), if (focused) Color.WHITE else 0xCC38BDF8.toInt())
    }

    private fun serviceBackground(base: Int, edge: Int, focused: Boolean) = GradientDrawable(
        GradientDrawable.Orientation.TL_BR,
        intArrayOf(darken(base), base, Color.rgb(7, 12, 27)),
    ).apply {
        cornerRadius = dp(15).toFloat()
        setStroke(dp(if (focused) 3 else 1), if (focused) Color.WHITE else edge)
    }

    private fun darken(color: Int): Int = Color.rgb(
        (Color.red(color) * 0.52f).toInt(),
        (Color.green(color) * 0.52f).toInt(),
        (Color.blue(color) * 0.58f).toInt(),
    )

    private fun rounded(color: Int, radius: Int) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = radius.toFloat()
    }

    private fun dp(value: Int): Int = (value * density * uiScale).toInt()
    private fun sp(value: Int): Float = value * uiScale

    private class GradientHeadline(context: Context) : TextView(context) {
        override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
            super.onSizeChanged(w, h, oldw, oldh)
            if (w > 0) paint.shader = LinearGradient(
                0f, 0f, w.toFloat(), 0f,
                intArrayOf(LIME, Tema.DESTAQUE),
                null,
                Shader.TileMode.CLAMP,
            )
        }
    }

    private class PlayMarkView(context: Context) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeJoin = Paint.Join.ROUND; strokeCap = Paint.Cap.ROUND }
        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val size = min(width, height).toFloat()
            val x = (width - size) / 2f
            val y = (height - size) / 2f
            val outer = Path().apply {
                moveTo(x + size * .24f, y + size * .12f)
                quadTo(x + size * .15f, y + size * .08f, x + size * .15f, y + size * .20f)
                lineTo(x + size * .15f, y + size * .80f)
                quadTo(x + size * .15f, y + size * .94f, x + size * .28f, y + size * .87f)
                lineTo(x + size * .83f, y + size * .56f)
                quadTo(x + size * .94f, y + size * .50f, x + size * .82f, y + size * .43f)
                close()
            }
            paint.strokeWidth = size * .085f
            paint.shader = LinearGradient(x, y, x + size, y + size, CYAN, LIME, Shader.TileMode.CLAMP)
            canvas.drawPath(outer, paint)
            paint.shader = null
            paint.style = Paint.Style.FILL
            paint.color = LIME
            val inner = Path().apply {
                moveTo(x + size * .39f, y + size * .32f)
                lineTo(x + size * .68f, y + size * .50f)
                lineTo(x + size * .39f, y + size * .68f)
                close()
            }
            canvas.drawPath(inner, paint)
            paint.style = Paint.Style.STROKE
        }
    }

    private class SolidPlayGlyph(context: Context, private val color: Int) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL; this.color = this@SolidPlayGlyph.color }
        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val w = width.toFloat(); val h = height.toFloat()
            val path = Path().apply {
                moveTo(w * .25f, h * .12f)
                quadTo(w * .18f, h * .10f, w * .18f, h * .20f)
                lineTo(w * .18f, h * .80f)
                quadTo(w * .18f, h * .91f, w * .27f, h * .86f)
                lineTo(w * .79f, h * .55f)
                quadTo(w * .90f, h * .49f, w * .79f, h * .43f)
                close()
            }
            canvas.drawPath(path, paint)
        }
    }

    private class PrimeArrowView(context: Context) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(45, 184, 248)
            style = Paint.Style.STROKE
            strokeWidth = 4f * resources.displayMetrics.density
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val w = width.toFloat(); val h = height.toFloat()
            val path = Path().apply {
                moveTo(w * .12f, h * .25f)
                cubicTo(w * .35f, h * .92f, w * .75f, h * .96f, w * .90f, h * .42f)
            }
            canvas.drawPath(path, paint)
            canvas.drawLine(w * .77f, h * .41f, w * .91f, h * .39f, paint)
            canvas.drawLine(w * .91f, h * .39f, w * .87f, h * .57f, paint)
        }
    }

    private class CosmicBackdropView(context: Context) : View(context) {
        private val density = resources.displayMetrics.density
        private val base = Paint(Paint.ANTI_ALIAS_FLAG)
        private val stars = List(118) {
            val random = Random(it * 7919 + 31)
            Star(random.nextFloat(), random.nextFloat(), (0.45f + random.nextFloat() * 1.45f) * density, 75 + random.nextInt(150))
        }
        private val starPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val trailPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val w = width.toFloat(); val h = height.toFloat()
            canvas.drawColor(NAVY)
            base.shader = LinearGradient(0f, 0f, w, h,
                intArrayOf(Color.rgb(2, 6, 23), Color.rgb(8, 14, 32), Color.rgb(2, 6, 23)),
                null, Shader.TileMode.CLAMP)
            canvas.drawRect(0f, 0f, w, h, base)
            base.shader = RadialGradient(w * .81f, h * .40f, w * .42f,
                intArrayOf(0x4538BDF8, 0x141D63DC, 0x00020617), null, Shader.TileMode.CLAMP)
            canvas.drawRect(0f, 0f, w, h, base)
            base.shader = null

            val planetX = w * .87f
            val planetY = h * .12f
            val planetR = w * .19f
            base.shader = RadialGradient(planetX - planetR * .28f, planetY - planetR * .30f, planetR * 1.7f,
                intArrayOf(0xB738BDF8.toInt(), 0x781D63DC, 0x3A1D63DC, 0x15162038),
                floatArrayOf(0f, .42f, .77f, 1f), Shader.TileMode.CLAMP)
            canvas.drawCircle(planetX, planetY, planetR, base)
            base.shader = null
            trailPaint.color = 0x2438BDF8
            trailPaint.strokeWidth = 2f * density
            val orbit = Path().apply {
                moveTo(w * .39f, h * .48f)
                cubicTo(w * .55f, h * .08f, w * .73f, h * .06f, w * .99f, h * .25f)
            }
            canvas.drawPath(orbit, trailPaint)
            trailPaint.color = 0x221D63DC
            trailPaint.strokeWidth = 1f * density
            canvas.drawPath(Path().apply {
                moveTo(w * .52f, h * .58f)
                cubicTo(w * .70f, h * .38f, w * .80f, h * .26f, w, h * .17f)
            }, trailPaint)
            trailPaint.color = 0x3A38BDF8
            trailPaint.strokeWidth = 2.5f * density
            canvas.drawPath(Path().apply {
                moveTo(w * .46f, h * .70f)
                cubicTo(w * .58f, h * .48f, w * .70f, h * .49f, w * .84f, h * .65f)
            }, trailPaint)

            stars.forEach { star ->
                starPaint.color = Color.argb(star.alpha, 190, 222, 255)
                canvas.drawCircle(star.x * w, star.y * h, star.radius, starPaint)
            }
        }

        private data class Star(val x: Float, val y: Float, val radius: Float, val alpha: Int)
    }

    companion object {
        private val NAVY = Tema.FUNDO
        private val CYAN = Tema.DESTAQUE
        private val LIME = Tema.AZUL

        /** Escala de textos e medidas conforme a altura da TV. */
        fun escalaDaTela(context: Context): Float {
            val heightDp = (context.resources.displayMetrics.heightPixels / context.resources.displayMetrics.density).toInt()
            return when {
                heightDp < 390 -> 0.58f
                heightDp < 500 -> 0.68f
                heightDp < 650 -> 0.80f
                heightDp < 800 -> 0.90f
                else -> 1f
            }
        }
    }
}
