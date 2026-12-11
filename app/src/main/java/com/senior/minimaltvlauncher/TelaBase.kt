package com.senior.minimaltvlauncher

import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/** Onde e quanto a Menininha aparece numa tela. Tamanhos em dp; fracao usa a tela inteira. */
internal class Mascote(
    val gravidade: Int,
    val largura: Int = 0,
    val altura: Int = 0,
    val fracaoLargura: Float = 0f,
    val fracaoAltura: Float = 0f,
    val margemEsquerda: Int = 0,
    val margemTopo: Int = 0,
    val margemDireita: Int = 0,
    val margemBase: Int = 0,
    val deslocamentoY: Int = 0,
)

/** Posicoes da Menininha em cada tela do app. */
internal object Mascotes {
    fun splash() = Mascote(Gravity.RIGHT or Gravity.CENTER_VERTICAL, fracaoLargura = 0.46f, fracaoAltura = 1f)
    fun inicio() = Mascote(
        Gravity.RIGHT or Gravity.CENTER_VERTICAL,
        fracaoLargura = 0.60f, fracaoAltura = 0.96f, margemDireita = 18, deslocamentoY = 176,
    )
    fun saida() = Mascote(
        Gravity.RIGHT or Gravity.CENTER_VERTICAL,
        fracaoLargura = 0.38f, margemDireita = 48, margemTopo = 28, margemBase = 28,
    )
    fun catalogo() = Mascote(Gravity.RIGHT or Gravity.TOP, largura = 150, altura = 170, margemDireita = 40, margemTopo = 56)
    fun ajustes() = Mascote(Gravity.LEFT or Gravity.TOP, largura = 46, altura = 70, margemEsquerda = 56, margemTopo = 26)
}

private const val RODAPE_DP = 34

/**
 * Base de TODAS as telas do Menininha TV: fundo, aura e gata Menininha, e o rodape
 * "Venure · venure.com.br". O conteudo de cada tela vai em [area], que fica por cima
 * da gata e acima do rodape.
 */
internal open class TelaBase(
    context: Context,
    mascote: Mascote,
    fundo: View,
    private val escala: Float,
) : FrameLayout(context) {
    private val density = context.resources.displayMetrics.density
    private fun dp(valor: Int): Int = (valor * density * escala).toInt()

    /** Conteudo da tela. Ja fica acima da gata e livre do rodape. */
    val area: FrameLayout = FrameLayout(context).apply { clipChildren = false; clipToPadding = false }

    init {
        setBackgroundColor(Tema.FUNDO)
        clipChildren = false
        clipToPadding = false
        addView(fundo, LayoutParams(-1, -1))

        val metrics = context.resources.displayMetrics
        val largura = if (mascote.fracaoLargura > 0f) {
            (metrics.widthPixels * mascote.fracaoLargura).toInt()
        } else {
            dp(mascote.largura)
        }
        val altura = when {
            mascote.fracaoAltura > 0f -> (metrics.heightPixels * mascote.fracaoAltura).toInt()
            mascote.altura > 0 -> dp(mascote.altura)
            else -> ViewGroup.LayoutParams.MATCH_PARENT
        }
        fun posicao(w: Int, h: Int) = FrameLayout.LayoutParams(w, h, mascote.gravidade).apply {
            leftMargin = dp(mascote.margemEsquerda)
            topMargin = dp(mascote.margemTopo)
            rightMargin = dp(mascote.margemDireita)
            bottomMargin = dp(mascote.margemBase)
        }

        // A aura existe por um motivo tecnico: a gata e escura. Sem luz atras, vira silhueta.
        val auraAltura = if (altura > 0) (altura * 0.9f).toInt() else altura
        addView(View(context).apply {
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                gradientType = GradientDrawable.RADIAL_GRADIENT
                gradientRadius = largura * 0.7f
                colors = intArrayOf(0x55AEB8C4, 0x222446D8, 0x000F1C36)
            }
        }, posicao((largura * 1.15f).toInt(), auraAltura))

        addView(ImageView(context).apply {
            setImageResource(R.drawable.menininha)
            scaleType = ImageView.ScaleType.FIT_CENTER
            contentDescription = "Menininha, a gata mascote da Menininha TV"
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            translationY = dp(mascote.deslocamentoY).toFloat()
        }, posicao(largura, altura))

        addView(area, FrameLayout.LayoutParams(-1, -1).apply { bottomMargin = dp(RODAPE_DP) })
        addView(criarRodape(context), FrameLayout.LayoutParams(-1, dp(RODAPE_DP), Gravity.BOTTOM))
    }

    private fun criarRodape(context: Context): View = FrameLayout(context).apply {
        addView(View(context).apply { setBackgroundColor(Tema.BORDA) },
            FrameLayout.LayoutParams(-1, dp(1), Gravity.TOP))
        // Rodape da identidade: o desenho Gata-TV ao lado de "Venure · venure.com.br".
        val assinatura = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            contentDescription = Tema.RODAPE
        }
        assinatura.addView(ImageView(context).apply {
            setImageResource(R.drawable.ic_gata_tv)
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }, LinearLayout.LayoutParams(dp(20), dp(20)).apply { rightMargin = dp(8) })
        assinatura.addView(TextView(context).apply {
            text = Tema.RODAPE
            textSize = 13f * escala
            letterSpacing = 0.06f
            typeface = Fontes.corpoMedio(context)
            setTextColor(Tema.TEXTO_2)
            gravity = Gravity.CENTER_VERTICAL
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, -1))
        addView(assinatura, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, -1, Gravity.CENTER))
    }
}
