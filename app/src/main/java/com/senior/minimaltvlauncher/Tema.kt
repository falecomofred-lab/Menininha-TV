package com.senior.minimaltvlauncher

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat

/**
 * Paleta da identidade Menininha TV 1.0 (Gata-TV), da familia Venure (venure.com.br).
 * Tinta e Cobalto sao os mesmos da Venure; Pelo e Olho vem da propria Menininha.
 */
internal object Tema {
    val FUNDO = Color.rgb(15, 28, 54)            // #0F1C36 Tinta (mesma da Venure)
    val SUPERFICIE = Color.rgb(27, 43, 79)       // #1B2B4F
    val SUPERFICIE_ALTA = Color.rgb(36, 54, 94)  // #24365E
    val BORDA = Color.rgb(46, 67, 112)           // #2E4370
    val DESTAQUE = Color.rgb(210, 220, 90)       // #D2DC5A Olho (foco do controle; so em fundo escuro)
    val AZUL = Color.rgb(36, 70, 216)            // #2446D8 Cobalto (mesmo da Venure)
    val TEXTO = Color.rgb(243, 245, 241)         // #F3F5F1 Papel
    val TEXTO_2 = Color.rgb(174, 184, 196)       // #AEB8C4 Pelo claro
    val TEXTO_3 = Color.rgb(140, 152, 168)       // #8C98A8

    /** Assinatura obrigatoria no rodape de todas as telas. */
    const val RODAPE = "Venure · venure.com.br"
}

/** Fontes da marca: Fredoka (titulos) e Lexend (textos, leitura facil de longe). Arquivos em res/font. */
internal object Fontes {
    private fun carregar(context: Context, id: Int): Typeface =
        ResourcesCompat.getFont(context, id) ?: Typeface.DEFAULT

    fun titulo(context: Context): Typeface = carregar(context, R.font.fredoka_bold)
    fun negrito(context: Context): Typeface = carregar(context, R.font.fredoka_semibold)
    fun medio(context: Context): Typeface = carregar(context, R.font.lexend_medium)
    fun corpo(context: Context): Typeface = carregar(context, R.font.lexend_regular)
    fun corpoMedio(context: Context): Typeface = carregar(context, R.font.lexend_medium)
    fun corpoForte(context: Context): Typeface = carregar(context, R.font.lexend_semibold)

    // Sobrecargas para chamar direto de dentro de apply { } em uma View.
    fun titulo(view: View): Typeface = titulo(view.context)
    fun negrito(view: View): Typeface = negrito(view.context)
    fun medio(view: View): Typeface = medio(view.context)
    fun corpo(view: View): Typeface = corpo(view.context)
    fun corpoMedio(view: View): Typeface = corpoMedio(view.context)
    fun corpoForte(view: View): Typeface = corpoForte(view.context)

    /** Troca a fonte padrao do Android pelo Lexend em todo texto que nao definiu a sua. */
    fun aplicarCorpo(raiz: View) {
        if (raiz is TextView && (raiz.typeface == null || raiz.typeface == Typeface.DEFAULT)) {
            raiz.typeface = corpo(raiz.context)
        }
        if (raiz is ViewGroup) for (i in 0 until raiz.childCount) aplicarCorpo(raiz.getChildAt(i))
    }
}
