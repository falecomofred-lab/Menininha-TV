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
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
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
        // Logo oficial Gata-TV (identidade Menininha TV 1.0), desenhado em vetor: fica nitido em qualquer TV.
        brand.addView(ImageView(context).apply {
            setImageResource(R.drawable.logo_menininha_tv)
            adjustViewBounds = true
            scaleType = ImageView.ScaleType.FIT_START
            contentDescription = "Menininha TV"
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(40)))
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
            setTextColor(Tema.FUNDO)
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
        setColor(if (focused) 0x44D2DC5A else if (selected) 0x22D2DC5A else Color.TRANSPARENT)
        cornerRadius = dp(28).toFloat()
        setStroke(dp(if (focused || selected) 2 else 1), if (focused || selected) CYAN else Color.TRANSPARENT)
    }

    private fun ctaBackground(focused: Boolean) = GradientDrawable(
        GradientDrawable.Orientation.LEFT_RIGHT,
        intArrayOf(Tema.DESTAQUE, Tema.DESTAQUE),
    ).apply {
        cornerRadius = dp(34).toFloat()
        setStroke(dp(if (focused) 3 else 1), if (focused) Color.WHITE else 0xCCD2DC5A.toInt())
    }

    private fun serviceBackground(base: Int, edge: Int, focused: Boolean) = GradientDrawable(
        GradientDrawable.Orientation.TL_BR,
        intArrayOf(darken(base), base, Color.rgb(12, 22, 44)),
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
                intArrayOf(Tema.TEXTO_2, Tema.DESTAQUE),
                null,
                Shader.TileMode.CLAMP,
            )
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
                intArrayOf(Color.rgb(15, 28, 54), Color.rgb(22, 38, 72), Color.rgb(15, 28, 54)),
                null, Shader.TileMode.CLAMP)
            canvas.drawRect(0f, 0f, w, h, base)
            base.shader = RadialGradient(w * .81f, h * .40f, w * .42f,
                intArrayOf(0x457B93FF, 0x142446D8, 0x000F1C36), null, Shader.TileMode.CLAMP)
            canvas.drawRect(0f, 0f, w, h, base)
            base.shader = null

            val planetX = w * .87f
            val planetY = h * .12f
            val planetR = w * .19f
            base.shader = RadialGradient(planetX - planetR * .28f, planetY - planetR * .30f, planetR * 1.7f,
                intArrayOf(0xB77B93FF.toInt(), 0x782446D8, 0x3A2446D8, 0x1524365E),
                floatArrayOf(0f, .42f, .77f, 1f), Shader.TileMode.CLAMP)
            canvas.drawCircle(planetX, planetY, planetR, base)
            base.shader = null
            trailPaint.color = 0x247B93FF
            trailPaint.strokeWidth = 2f * density
            val orbit = Path().apply {
                moveTo(w * .39f, h * .48f)
                cubicTo(w * .55f, h * .08f, w * .73f, h * .06f, w * .99f, h * .25f)
            }
            canvas.drawPath(orbit, trailPaint)
            trailPaint.color = 0x222446D8
            trailPaint.strokeWidth = 1f * density
            canvas.drawPath(Path().apply {
                moveTo(w * .52f, h * .58f)
                cubicTo(w * .70f, h * .38f, w * .80f, h * .26f, w, h * .17f)
            }, trailPaint)
            trailPaint.color = 0x3A7B93FF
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
