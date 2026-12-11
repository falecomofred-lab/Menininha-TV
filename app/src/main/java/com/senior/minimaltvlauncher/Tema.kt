package com.senior.minimaltvlauncher

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat

/** Paleta da Venure (venure.com.br), usada em todas as telas do Menininha TV. */
internal object Tema {
    val FUNDO = Color.rgb(2, 6, 23)              // #020617
    val SUPERFICIE = Color.rgb(15, 23, 42)       // #0F172A
    val SUPERFICIE_ALTA = Color.rgb(22, 32, 56)  // #162038
    val BORDA = Color.rgb(30, 41, 59)            // #1E293B
    val DESTAQUE = Color.rgb(56, 189, 248)       // #38BDF8
    val AZUL = Color.rgb(29, 99, 220)            // #1D63DC
    val TEXTO = Color.rgb(248, 250, 252)         // #F8FAFC
    val TEXTO_2 = Color.rgb(203, 213, 225)       // #CBD5E1
    val TEXTO_3 = Color.rgb(148, 163, 184)       // #94A3B8

    /** Assinatura obrigatoria no rodape de todas as telas. */
    const val RODAPE = "Venure · venure.com.br"
}

/** Fontes da marca: Plus Jakarta Sans (titulos) e Inter (textos). Arquivos em res/font. */
internal object Fontes {
    private fun carregar(context: Context, id: Int): Typeface =
        ResourcesCompat.getFont(context, id) ?: Typeface.DEFAULT

    fun titulo(context: Context): Typeface = carregar(context, R.font.plus_jakarta_sans_extrabold)
    fun negrito(context: Context): Typeface = carregar(context, R.font.plus_jakarta_sans_bold)
    fun medio(context: Context): Typeface = carregar(context, R.font.plus_jakarta_sans_medium)
    fun corpo(context: Context): Typeface = carregar(context, R.font.inter_regular)
    fun corpoMedio(context: Context): Typeface = carregar(context, R.font.inter_medium)
    fun corpoForte(context: Context): Typeface = carregar(context, R.font.inter_semibold)

    // Sobrecargas para chamar direto de dentro de apply { } em uma View.
    fun titulo(view: View): Typeface = titulo(view.context)
    fun negrito(view: View): Typeface = negrito(view.context)
    fun medio(view: View): Typeface = medio(view.context)
    fun corpo(view: View): Typeface = corpo(view.context)
    fun corpoMedio(view: View): Typeface = corpoMedio(view.context)
    fun corpoForte(view: View): Typeface = corpoForte(view.context)

    /** Troca a fonte padrao do Android pelo Inter em todo texto que nao definiu a sua. */
    fun aplicarCorpo(raiz: View) {
        if (raiz is TextView && (raiz.typeface == null || raiz.typeface == Typeface.DEFAULT)) {
            raiz.typeface = corpo(raiz.context)
        }
        if (raiz is ViewGroup) for (i in 0 until raiz.childCount) aplicarCorpo(raiz.getChildAt(i))
    }
}
