package com.senior.minimaltvlauncher
import android.app.Dialog
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.ActivityNotFoundException
import android.animation.ValueAnimator
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.MediaController
import android.widget.ProgressBar
import android.widget.Spinner
import android.widget.TextView
import android.widget.VideoView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.RecyclerView
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import android.util.LruCache
import androidx.activity.OnBackPressedCallback
class MainActivity : ComponentActivity() {
    private val bg = Tema.FUNDO
    private val panel = Tema.SUPERFICIE
    private val azul = Tema.AZUL
    private val destaque = Tema.DESTAQUE
    private val white = Tema.TEXTO
    private val muted = Tema.TEXTO_2
    // Mesma paleta da home: a abertura e a saida preparam a tela principal.
    private val navy = Tema.FUNDO
    private val cyan = Tema.DESTAQUE
    private lateinit var repository: AppRepository
    private lateinit var channelsGrid: RecyclerView
    private lateinit var channelAdapter: ChannelAdapter
    private lateinit var countrySpinner: Spinner
    private lateinit var search: EditText
    private lateinit var countLabel: TextView
    private lateinit var statusLabel: TextView
    private lateinit var categoryStrip: LinearLayout
    private lateinit var streamingStrip: LinearLayout
    private var catalog: TvCatalog? = null
    private var selectedCountry = "ALL"
    private var selectedCategory = ""
    private var query = ""
    private val imageExecutor = Executors.newFixedThreadPool(4)
    private val logoCache = object : LruCache<String, Bitmap>(12 * 1024 * 1024) {}
    private val splashHandler = Handler(Looper.getMainLooper())
    private var splashVisible = true
    private var pendingHomeTab: String? = null
    private var homeScreen: MenininhaHomeScreen? = null
    private enum class Tela { SPLASH, HOME, CATALOGO, SAIDA, AJUSTES }
    private var telaAtual = Tela.SPLASH
    /** Era 5600. Abertura que se ve toda vez que liga a TV nao pode cansar. */
    private val SPLASH_MS = 2600L

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        repository = AppRepository(this)
        window.statusBarColor = bg
        window.navigationBarColor = bg
        applyTvFullscreen()
        mostrarTela(createSplash())
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when (telaAtual) {
                    Tela.SPLASH -> abrirHome()
                    Tela.CATALOGO -> returnToHome()
                    Tela.HOME -> mostrarSaida()
                    Tela.SAIDA -> fecharSaida()
                    Tela.AJUSTES -> fecharSaida()
                }
            }
        })
    }

    @Suppress("DEPRECATION")
    private fun applyTvFullscreen() {
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_FULLSCREEN or
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            )
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyTvFullscreen()
    }

    private fun createHomeScreen(): View {
        val screen = MenininhaHomeScreen(
            context = this,
            onExplore = { openMainScreen() },
            onNavigate = { destination ->
                when (destination) {
                    "Início" -> Unit
                    "Apps" -> homeScreen?.focusFirstService()
                    "Ajustes" -> mostrarAjustes()
                    else -> openMainScreen(destination)
                }
            },
            onAppSelected = ::launchHomeApp,
        )
        homeScreen = screen
        return screen
    }

    private fun returnToHome() {
        splashVisible = true
        telaAtual = Tela.HOME
        pendingHomeTab = null
        selectedCategory = ""
        selectedCountry = "ALL"
        query = ""
        mostrarTela(createHomeScreen())
    }

    // =====================================================================
    // TELA 1 - INICIALIZACAO (splash)
    //
    // Antes esta funcao existia e NUNCA era chamada: o onCreate ia direto
    // para a home. A abertura inteira era codigo morto.
    //
    // Mudancas: fundo NAVY (o mesmo da home, para a abertura preparar a
    // tela seguinte em vez de contradize-la), arte de 1000x1667 no lugar
    // da de 200x200 que esticava e borrava, e 2,6s no lugar de 5,6s -
    // abertura que a pessoa ve toda vez que liga a TV nao pode cansar.
    // =====================================================================
    private fun createSplash(): View {
        val root = TelaBase(this, Mascotes.splash(), TechBackdropView(this), layoutScale).apply {
            isFocusable = true
            isFocusableInTouchMode = true
            setOnClickListener { abrirHome() }
            setOnKeyListener { _, keyCode, event ->
                if (event.action == KeyEvent.ACTION_DOWN && keyCode in listOf(
                        KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_BACK,
                        KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN,
                        KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT,
                    )
                ) { abrirHome(); true } else false
            }
        }
        // Sombra da esquerda para a direita: da contraste ao texto sem
        // escurecer a mascote.
        val shade = View(this).apply {
            background = GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                intArrayOf(navy, navy, 0xCC0F1C36.toInt(), 0x000F1C36),
            )
        }
        root.area.addView(shade, FrameLayout.LayoutParams(-1, -1))
        root.area.addView(FireworksView(this), FrameLayout.LayoutParams(-1, -1))

        val copy = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(56), dp(20), dp(24), dp(20))
            alpha = 0f
            translationY = dp(12).toFloat()
        }
        copy.addView(ImageView(this).apply {
            setImageResource(R.drawable.logo_menininha_tv)
            adjustViewBounds = true
            scaleType = ImageView.ScaleType.FIT_START
            contentDescription = "Menininha TV"
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(44)))
        copy.addView(TextView(this).apply {
            text = "Uma nova forma\nde assistir."
            textSize = sp(38)
            setLineSpacing(dp(2).toFloat(), 1f)
            typeface = Fontes.negrito(this)
            setTextColor(white)
            setPadding(0, dp(14), 0, dp(6))
        })
        copy.addView(TextView(this).apply {
            text = "Com carinho para a Menininha."
            textSize = sp(17)
            setTextColor(Tema.TEXTO_2)
        })
        copy.addView(TextView(this).apply {
            text = "VENURE INTELIGÊNCIA"
            textSize = sp(11)
            letterSpacing = 0.05f
            typeface = Fontes.corpoForte(this)
            setTextColor(cyan)
            background = rounded(Tema.SUPERFICIE, dp(18))
            setPadding(dp(14), dp(9), dp(14), dp(9))
        }, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { topMargin = dp(24) })
        root.area.addView(
            copy,
            FrameLayout.LayoutParams(
                (resources.displayMetrics.widthPixels * .60f).toInt(), -1,
                Gravity.LEFT or Gravity.CENTER_VERTICAL,
            ),
        )
        copy.animate().alpha(1f).translationY(0f).setDuration(300).setStartDelay(150).start()

        val skip = TextView(this).apply {
            text = "APERTE OK PARA PULAR"
            textSize = sp(11)
            letterSpacing = 0.12f
            typeface = Fontes.corpoForte(this)
            setTextColor(Tema.TEXTO_2)
            gravity = Gravity.CENTER
            setPadding(dp(16), dp(10), dp(16), dp(10))
            background = rounded(0x660F1C36, dp(18))
        }
        root.area.addView(
            skip,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL,
            ).apply { bottomMargin = dp(22) },
        )

        // Barra de tempo: diz quanto falta para a abertura sair sozinha.
        // Anima scaleX (nao a largura) para rodar no compositor - numa TV
        // fraca, animar largura disputa a CPU com o resto da abertura.
        val barra = View(this).apply {
            setBackgroundColor(cyan)
            pivotX = 0f
            scaleX = 0f
        }
        root.area.addView(barra, FrameLayout.LayoutParams(-1, dp(3), Gravity.BOTTOM))
        ValueAnimator.ofFloat(0f, 1f).apply {
            duration = SPLASH_MS
            addUpdateListener { barra.scaleX = it.animatedValue as Float }
            start()
        }

        root.post { root.requestFocus() }
        splashHandler.postDelayed({ abrirHome() }, SPLASH_MS)
        return root
    }

    /** Da abertura para a home. Chamado pelo tempo, pelo OK ou por qualquer tecla. */
    private fun abrirHome() {
        if (telaAtual == Tela.HOME) return
        splashHandler.removeCallbacksAndMessages(null)
        telaAtual = Tela.HOME
        splashVisible = true
        pendingHomeTab = null
        mostrarTela(createHomeScreen())
    }

    // =====================================================================
    // TELA 3 - SAIDA
    //
    // Nao existia: na home, o Back nao fazia nada. Agora ele traz a
    // despedida, com a Menininha e duas saidas claras.
    //
    // Sobre "sair" num launcher: este app E a tela inicial da TV. Sair
    // devolve o controle ao sistema; a TV continua ligada. Por isso o
    // botao se chama "Sair para a TV" e nao "Desligar" - prometer
    // desligar e nao desligar e pior do que nao oferecer.
    // =====================================================================
    private fun createExitScreen(): View {
        val root = TelaBase(this, Mascotes.saida(), TechBackdropView(this), layoutScale).apply {
            isFocusable = true
            isFocusableInTouchMode = true
        }

        val copy = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(64), dp(20), dp(24), dp(20))
            alpha = 0f
            translationY = dp(12).toFloat()
        }
        copy.addView(TextView(this).apply {
            text = "ATÉ LOGO"
            textSize = sp(14)
            letterSpacing = 0.14f
            typeface = Fontes.corpoForte(this)
            setTextColor(destaque)
        })
        copy.addView(TextView(this).apply {
            text = "A Menininha fica\nde olho na TV."
            textSize = sp(40)
            setLineSpacing(dp(2).toFloat(), 1f)
            typeface = Fontes.titulo(this)
            setTextColor(white)
            setPadding(0, dp(12), 0, dp(10))
        })
        copy.addView(TextView(this).apply {
            text = "Quando voltar, ela está aqui."
            textSize = sp(18)
            setTextColor(Tema.TEXTO_2)
        })

        val botoes = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(30), 0, 0)
            clipChildren = false
        }

        // "Ficar" vem primeiro e recebe o foco: o caminho seguro e o padrao.
        val ficar = botaoTv("Continuar assistindo", cyan, Tema.FUNDO) { fecharSaida() }
        val sair = botaoTv("Sair para a TV", Tema.SUPERFICIE_ALTA, white) {
            // Fecha a pilha deste app. A TV continua ligada e o sistema
            // assume - num launcher nao existe "fechar a TV".
            finishAffinity()
        }
        botoes.addView(ficar, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
        ))
        botoes.addView(sair, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { leftMargin = dp(14) })
        copy.addView(botoes)


        root.area.addView(
            copy,
            FrameLayout.LayoutParams(
                (resources.displayMetrics.widthPixels * .60f).toInt(), -1,
                Gravity.LEFT or Gravity.CENTER_VERTICAL,
            ),
        )
        copy.animate().alpha(1f).translationY(0f).setDuration(300).setStartDelay(100).start()
        root.post { ficar.requestFocus() }
        return root
    }

    /** Botao de TV: alvo grande, foco visivel de longe, sem depender de cor. */
    private fun botaoTv(
        rotulo: String,
        corFundo: Int,
        corTexto: Int,
        aoClicar: () -> Unit,
    ): TextView = TextView(this).apply {
        text = rotulo
        textSize = sp(18)
        typeface = Fontes.negrito(this)
        setTextColor(corTexto)
        gravity = Gravity.CENTER
        isFocusable = true
        isFocusableInTouchMode = false
        isClickable = true
        contentDescription = rotulo
        setPadding(dp(28), dp(14), dp(28), dp(14))
        background = rounded(corFundo, dp(14))
        onFocusChangeListener = View.OnFocusChangeListener { view, focado ->
            view.animate()
                .scaleX(if (focado) 1.06f else 1f)
                .scaleY(if (focado) 1.06f else 1f)
                .setDuration(150).start()
            view.elevation = if (focado) dp(10).toFloat() else 0f
        }
        setOnClickListener { aoClicar() }
    }

    private fun mostrarSaida() {
        if (telaAtual == Tela.SAIDA) return
        telaAtual = Tela.SAIDA
        mostrarTela(createExitScreen())
    }

    private fun fecharSaida() {
        telaAtual = Tela.HOME
        splashVisible = true
        mostrarTela(createHomeScreen())
    }

    // =====================================================================
    // TELA 4 - AJUSTES
    //
    // As telas de Wi-Fi, contas e armazenamento pertencem ao Android:
    // nenhum aplicativo pode redesenha-las. O que da para fazer, e o que
    // esta feito aqui, e que a PORTA para elas tenha a cara da casa, em
    // vez de jogar a pessoa no painel de fabrica sem aviso.
    // =====================================================================
    private fun createSettingsScreen(): View {
        val root = TelaBase(this, Mascotes.ajustes(), TechBackdropView(this), layoutScale)

        val coluna = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(56), dp(26), dp(56), dp(14))
        }

        // A gata encabeca esta tela como encabeca todas as outras.
        val cabecalho = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(46), 0, 0, 0)
        }
        val titulo = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), 0, 0, 0)
        }
        titulo.addView(TextView(this).apply {
            text = "Ajustes"
            textSize = sp(30)
            typeface = Fontes.titulo(this)
            setTextColor(white)
        })
        titulo.addView(TextView(this).apply {
            text = "MENININHA TV"
            textSize = sp(12)
            letterSpacing = 0.14f
            typeface = Fontes.corpoForte(this)
            setTextColor(cyan)
        })
        cabecalho.addView(titulo)
        coluna.addView(cabecalho, LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT))

        coluna.addView(TextView(this).apply {
            text = "Rede, aplicativos e sistema são telas do Android e abrem fora daqui."
            textSize = sp(13)
            setTextColor(Tema.TEXTO_3)
            setPadding(dp(2), dp(14), 0, 0)
        })

        val grade = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            clipChildren = false
            setPadding(0, dp(18), 0, 0)
        }
        val atalhos = listOf(
            Triple("Wi-Fi e rede", "Conexão da TV", "android.settings.WIFI_SETTINGS"),
            Triple("Aplicativos", "Instalados na TV", "android.settings.APPLICATION_SETTINGS"),
            Triple("Imagem e som", "Tela e áudio", "android.settings.DISPLAY_SETTINGS"),
            Triple("Sistema", "Painel completo", "android.settings.SETTINGS"),
        )
        var primeiro: View? = null
        atalhos.forEach { (rotulo, descricao, acao) ->
            val card = cardAjuste(rotulo, descricao) { abrirAjusteDoSistema(acao, rotulo) }
            if (primeiro == null) primeiro = card
            grade.addView(card, LinearLayout.LayoutParams(0, dp(104), 1f).apply {
                if (grade.childCount > 0) leftMargin = dp(12)
            })
        }
        coluna.addView(grade, LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT))

        // Bloco "sobre": o unico lugar 100% da casa nesta tela.
        val sobre = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = rounded(panel, dp(14))
            setPadding(dp(20), dp(16), dp(20), dp(16))
        }
        sobre.addView(TextView(this).apply {
            text = "Sobre"
            textSize = sp(12)
            letterSpacing = 0.12f
            typeface = Fontes.corpoForte(this)
            setTextColor(cyan)
        })
        sobre.addView(TextView(this).apply {
            text = "Menininha TV · versão 1.0"
            textSize = sp(17)
            setTextColor(white)
            setPadding(0, dp(6), 0, 0)
        })
        sobre.addView(TextView(this).apply {
            text = "Desenvolvido por Venure · venure.com.br — com carinho para a Menininha."
            textSize = sp(13)
            setTextColor(Tema.TEXTO_3)
            setPadding(0, dp(4), 0, 0)
        })
        coluna.addView(sobre, LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            topMargin = dp(16)
        })

        val voltar = botaoTv("Voltar ao início", cyan, Tema.FUNDO) { fecharSaida() }
        coluna.addView(voltar, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { topMargin = dp(16) })


        root.area.addView(coluna, FrameLayout.LayoutParams(-1, -1))
        root.post { (primeiro ?: voltar).requestFocus() }
        return root
    }

    /** Card de ajuste: alvo grande e foco visivel, como manda uma tela de TV. */
    private fun cardAjuste(rotulo: String, descricao: String, aoClicar: () -> Unit): View {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            isFocusable = true
            isFocusableInTouchMode = false
            isClickable = true
            contentDescription = "$rotulo. $descricao"
            background = bordered(panel, false)
            setPadding(dp(18), dp(14), dp(18), dp(14))
            setOnClickListener { aoClicar() }
        }
        card.addView(TextView(this).apply {
            text = rotulo
            textSize = sp(18)
            typeface = Fontes.negrito(this)
            setTextColor(white)
        })
        card.addView(TextView(this).apply {
            text = descricao
            textSize = sp(13)
            setTextColor(Tema.TEXTO_3)
            setPadding(0, dp(4), 0, 0)
        })
        card.onFocusChangeListener = View.OnFocusChangeListener { view, focado ->
            view.background = bordered(panel, focado)
            view.animate().scaleX(if (focado) 1.04f else 1f).scaleY(if (focado) 1.04f else 1f)
                .setDuration(150).start()
            view.elevation = if (focado) dp(8).toFloat() else 0f
        }
        return card
    }

    /** Abre uma tela do Android. Se a TV nao tiver aquela tela, avisa em vez de sumir. */
    private fun abrirAjusteDoSistema(acao: String, rotulo: String) {
        try {
            startActivity(Intent(acao).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: ActivityNotFoundException) {
            try {
                startActivity(Intent("android.settings.SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (_: ActivityNotFoundException) {
                Toast.makeText(this, "Esta TV não oferece a tela de $rotulo.", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun mostrarAjustes() {
        if (telaAtual == Tela.AJUSTES) return
        telaAtual = Tela.AJUSTES
        mostrarTela(createSettingsScreen())
    }

    private fun openMainScreen(initialTab: String? = null) {
        if (!splashVisible) return
        splashVisible = false
        telaAtual = Tela.CATALOGO
        pendingHomeTab = initialTab
        selectedCountry = "ALL"
        selectedCategory = ""
        query = ""
        splashHandler.removeCallbacksAndMessages(null)
        mostrarTela(createScreen())
        repository.loadCatalog(
            onStatus = { message -> runOnUiThread { statusLabel.text = message; statusLabel.visibility = View.VISIBLE } },
            onReady = { data -> runOnUiThread { showCatalog(data) } },
            onError = { message -> runOnUiThread { showCatalogError(message) } },
        )
    }
    private fun createScreen(): View {
        val root = TelaBase(this, Mascotes.catalogo(), TechBackdropView(this), layoutScale)
        val metrics = resources.displayMetrics
        val safeHorizontal = maxOf(dp(26), (metrics.widthPixels * 0.045f).toInt())
        val safeVertical = maxOf(dp(8), (metrics.heightPixels * 0.025f).toInt())
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(safeHorizontal, safeVertical, safeHorizontal, safeVertical)
        }
        root.area.addView(content, FrameLayout.LayoutParams(-1, -1))
        val header = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
        val brand = FrameLayout(this).apply {
            addView(ImageView(this@MainActivity).apply {
                setImageResource(R.drawable.logo_menininha_tv)
                adjustViewBounds = true
                scaleType = ImageView.ScaleType.FIT_START
                contentDescription = "Menininha TV"
            }, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(36), Gravity.LEFT or Gravity.CENTER_VERTICAL))
        }
        header.addView(brand, LinearLayout.LayoutParams(0, dp(42), 1f))
        val backToHome = TextView(this).apply {
            text = "‹  INÍCIO"
            textSize = sp(13)
            typeface = Fontes.corpoForte(this)
            setTextColor(white)
            gravity = Gravity.CENTER
            isFocusable = true
            isFocusableInTouchMode = false
            background = bordered(panel, false)
            setPadding(dp(16), 0, dp(16), 0)
            contentDescription = "Voltar à tela inicial"
            setOnClickListener { returnToHome() }
            onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
                view.background = bordered(if (focused) Tema.SUPERFICIE_ALTA else panel, focused)
                view.animate().scaleX(if (focused) 1.035f else 1f).scaleY(if (focused) 1.035f else 1f).setDuration(130).start()
            }
        }
        header.addView(backToHome, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(38)).apply { rightMargin = dp(18) })
        val techBrand = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_VERTICAL or Gravity.RIGHT }
        techBrand.addView(TextView(this).apply {
            text = "◈  VENURE INTELIGÊNCIA"
            textSize = sp(12)
            typeface = Fontes.corpoForte(this)
            letterSpacing = 0.06f
            setTextColor(Tema.DESTAQUE)
            gravity = Gravity.RIGHT
        })
        techBrand.addView(TextView(this).apply {
            text = "PROCESSADOR IA  ·  CANAIS DO MUNDO"
            textSize = sp(9)
            letterSpacing = 0.08f
            setTextColor(muted)
            gravity = Gravity.RIGHT
            setPadding(0, dp(3), 0, 0)
        })
        header.addView(techBrand, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(42)))
        content.addView(header)
        val hero = FrameLayout(this).apply {
            background = GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                intArrayOf(Tema.SUPERFICIE_ALTA, Tema.SUPERFICIE, Tema.FUNDO),
            ).apply { cornerRadius = dp(26).toFloat(); setStroke(dp(1), Tema.BORDA) }
            clipToOutline = true
        }
        hero.addView(View(this).apply {
            background = GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                intArrayOf(0xFF1B2B4F.toInt(), 0xE61B2B4F.toInt(), 0x351B2B4F, Color.TRANSPARENT),
            )
        }, FrameLayout.LayoutParams(-1, -1))
        val heroCopy = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(30), dp(14), dp(12), dp(14))
        }
        heroCopy.addView(TextView(this).apply {
            text = "VENURE INTELIGÊNCIA APRESENTA"
            textSize = sp(10)
            letterSpacing = .16f
            typeface = Fontes.corpoForte(this)
            setTextColor(Tema.DESTAQUE)
        })
        heroCopy.addView(TextView(this).apply {
            text = "Oi, eu sou a\nMenininha!"
            textSize = sp(31)
            setLineSpacing(dp(1).toFloat(), 1f)
            typeface = Fontes.titulo(this)
            setTextColor(white)
            setPadding(0, dp(8), 0, dp(5))
        })
        heroCopy.addView(TextView(this).apply {
            text = "O mundo inteiro de canais,\ncom a estrela da casa."
            textSize = sp(14)
            setLineSpacing(dp(2).toFloat(), 1f)
            setTextColor(Tema.TEXTO_2)
        })
        val explore = TextView(this).apply {
            text = "▶   EXPLORAR CANAIS"
            textSize = sp(12)
            letterSpacing = .045f
            typeface = Fontes.corpoForte(this)
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            isFocusable = true
            isFocusableInTouchMode = false
            background = bordered(azul, false)
            setPadding(dp(18), dp(11), dp(18), dp(11))
            contentDescription = "Explorar canais ao vivo"
            setOnClickListener {
                channelsGrid.post {
                    if (channelsGrid.childCount > 0) channelsGrid.getChildAt(0).requestFocus()
                    else countrySpinner.requestFocus()
                }
            }
            onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
                view.background = bordered(if (focused) destaque else azul, focused)
                view.animate().scaleX(if (focused) 1.045f else 1f).scaleY(if (focused) 1.045f else 1f).setDuration(160).start()
                if (focused) view.elevation = dp(10).toFloat() else view.elevation = 0f
            }
        }
        heroCopy.addView(explore, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(13) })
        hero.addView(heroCopy, FrameLayout.LayoutParams(dp(565), -1, Gravity.LEFT or Gravity.CENTER_VERTICAL))
        val heroParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(174)).apply { topMargin = dp(8); bottomMargin = dp(10) }
        content.addView(hero, heroParams)
        val servicesTitle = TextView(this).apply { text = "SEUS STREAMINGS"; textSize = sp(12); letterSpacing = 0.12f; typeface = Fontes.corpoForte(this); setTextColor(muted); setPadding(dp(2), 0, 0, dp(5)) }
        content.addView(servicesTitle, LinearLayout.LayoutParams(-1, dp(20)))
        val servicesScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; clipToPadding = false }
        streamingStrip = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        servicesScroll.addView(streamingStrip)
        content.addView(servicesScroll, LinearLayout.LayoutParams(-1, dp(68)).apply { bottomMargin = dp(4) })
        renderStreamingApps()
        val controls = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
        countrySpinner = Spinner(this).apply {
            setBackground(rounded(panel, dp(10)))
            setPadding(dp(13), dp(2), dp(13), dp(2))
            contentDescription = "Escolher país dos canais"
        }
        controls.addView(countrySpinner, LinearLayout.LayoutParams(dp(250), dp(44)))
        search = EditText(this).apply {
            hint = "Buscar canal"
            setHintTextColor(muted)
            setTextColor(white)
            textSize = sp(16)
            setSingleLine(true)
            imeOptions = android.view.inputmethod.EditorInfo.IME_ACTION_SEARCH
            setPadding(dp(16), 0, dp(16), 0)
            background = rounded(panel, dp(10))
            setCompoundDrawablePadding(dp(8))
        }
        controls.addView(search, LinearLayout.LayoutParams(dp(360), dp(44)).apply { leftMargin = dp(12) })
        countLabel = TextView(this).apply { textSize = sp(15); setTextColor(muted); gravity = Gravity.CENTER_VERTICAL; setPadding(dp(20), 0, 0, 0) }
        controls.addView(countLabel, LinearLayout.LayoutParams(0, dp(44), 1f))
        content.addView(controls)
        val categoriesScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            clipToPadding = false
            setPadding(0, dp(8), 0, dp(4))
        }
        categoryStrip = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        categoriesScroll.addView(categoryStrip)
        content.addView(categoriesScroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46)))
        statusLabel = TextView(this).apply {
            text = "Conectando ao catálogo mundial de canais…"
            textSize = sp(13)
            setTextColor(muted)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), 0, dp(4), 0)
            minHeight = dp(30)
        }
        channelsGrid = RecyclerView(this).apply {
            layoutManager = GridLayoutManager(this@MainActivity, columns())
            clipToPadding = false
            setPadding(dp(2), dp(4), dp(2), dp(8))
            descendantFocusability = ViewGroup.FOCUS_AFTER_DESCENDANTS
        }
        channelAdapter = ChannelAdapter(::playChannel)
        channelsGrid.adapter = channelAdapter
        content.addView(statusLabel, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(30)))
        content.addView(channelsGrid, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { query = s?.toString().orEmpty(); renderChannels() }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        return root
    }
    override fun onResume() {
        super.onResume()
        if (::streamingStrip.isInitialized) renderStreamingApps()
    }
    private fun showCatalog(data: TvCatalog) {
        catalog = data
        pendingHomeTab?.let { tab ->
            val words = when (tab) {
                "Filmes" -> listOf("movie", "film", "filme", "cinema")
                "Séries" -> listOf("series", "show", "soap")
                "Infantil" -> listOf("kids", "child", "cartoon", "family", "infantil")
                else -> emptyList()
            }
            selectedCategory = data.categories.firstOrNull { category ->
                val searchable = "${category.id} ${category.name}".lowercase()
                words.any(searchable::contains)
            }?.id.orEmpty()
            pendingHomeTab = null
        }
        statusLabel.text = ""
        statusLabel.setTextColor(muted)
        statusLabel.visibility = View.GONE
        (statusLabel.parent as? ViewGroup)?.let { parent ->
            (0 until parent.childCount).map { parent.getChildAt(it) }.filter { it.tag == "retry" }.forEach(parent::removeView)
        }
        val options = listOf("🌎  Todo o mundo") + data.countries.map { "${it.flag}  ${it.name} (${it.count})" }
        val adapter = object : ArrayAdapter<String>(this, android.R.layout.simple_spinner_item, options) {
            override fun getView(position: Int, convertView: View?, parent: ViewGroup): View = style(super.getView(position, convertView, parent))
            override fun getDropDownView(position: Int, convertView: View?, parent: ViewGroup): View = style(super.getDropDownView(position, convertView, parent))
            private fun style(view: View): View { (view as? TextView)?.apply { setTextColor(white); textSize = sp(15); setPadding(dp(12), dp(10), dp(12), dp(10)) }; view.setBackgroundColor(panel); return view }
        }.also { it.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item) }
        countrySpinner.adapter = adapter
        countrySpinner.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onNothingSelected(parent: android.widget.AdapterView<*>?) = Unit
            override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, position: Int, id: Long) {
                selectedCountry = if (position == 0) "ALL" else data.countries[position - 1].code
                selectedCategory = ""
                renderCategories()
                renderChannels()
            }
        }
        renderCategories()
        renderChannels()
        channelsGrid.post { channelsGrid.findViewHolderForAdapterPosition(0)?.itemView?.requestFocus() }
    }
    private fun showCatalogError(message: String) {
        statusLabel.text = message
        statusLabel.setTextColor(destaque)
        statusLabel.visibility = View.VISIBLE
        val retry = TextView(this).apply {
            text = "Tentar novamente"
            textSize = sp(16)
            setTextColor(white)
            gravity = Gravity.CENTER
            isFocusable = true
            background = rounded(azul, dp(10))
            setPadding(dp(22), dp(11), dp(22), dp(11))
            setOnClickListener {
                setTextColor(muted)
                statusLabel.text = "Conectando ao catálogo mundial de canais…"
                repository.loadCatalog(
                    onStatus = { text -> runOnUiThread { statusLabel.text = text; statusLabel.visibility = View.VISIBLE } },
                    onReady = { data -> runOnUiThread { showCatalog(data) } },
                    onError = { error -> runOnUiThread { showCatalogError(error) } },
                )
            }
        }
        val host = (statusLabel.parent as? ViewGroup) ?: return
        if (host is LinearLayout) {
            val existing = (0 until host.childCount).map { host.getChildAt(it) }.firstOrNull { it.tag == "retry" }
            if (existing == null) { retry.tag = "retry"; host.addView(retry, host.indexOfChild(channelsGrid), LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(48)).apply { gravity = Gravity.CENTER; bottomMargin = dp(8) }) }
            retry.requestFocus()
        }
    }
    private fun renderStreamingApps() {
        if (!::streamingStrip.isInitialized) return
        streamingStrip.removeAllViews()
        val targets = listOf("Prime Video", "Globoplay", "Netflix")
        val matches = mutableMapOf<String, android.content.pm.ResolveInfo>()
        val categories = listOf(Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER)
        categories.forEach { category ->
            val intent = Intent(Intent.ACTION_MAIN).addCategory(category)
            @Suppress("DEPRECATION")
            packageManager.queryIntentActivities(intent, 0).forEach { info ->
                val label = info.loadLabel(packageManager).toString()
                val haystack = (label + " " + info.activityInfo.packageName).lowercase()
                val service = when {
                    "netflix" in haystack -> "Netflix"
                    "globoplay" in haystack || "globo" in haystack -> "Globoplay"
                    "prime video" in haystack || "amazon video" in haystack || "com.amazon.avod" in haystack -> "Prime Video"
                    else -> null
                }
                if (service != null) matches.putIfAbsent(service, info)
            }
        }
        targets.forEach { service ->
            val found = matches[service]
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                isFocusable = true
                background = rounded(panel, dp(12))
                setPadding(dp(12), dp(8), dp(16), dp(8))
                contentDescription = if (found != null) "Abrir $service" else "$service não instalado. Instale pela loja de aplicativos da TV."
                setOnClickListener {
                    if (found == null) {
                        Toast.makeText(this@MainActivity, "Instale $service pela loja de aplicativos da sua TV.", Toast.LENGTH_LONG).show()
                    } else {
                        try {
                            val launch = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER).addCategory(Intent.CATEGORY_LAUNCHER)
                            launch.component = android.content.ComponentName(found.activityInfo.packageName, found.activityInfo.name)
                            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            startActivity(launch)
                        } catch (_: ActivityNotFoundException) {
                            Toast.makeText(this@MainActivity, "Não consegui abrir $service. Tente novamente.", Toast.LENGTH_LONG).show()
                        }
                    }
                }
                onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
                    view.background = bordered(panel, focused)
                    view.animate().scaleX(if (focused) 1.04f else 1f).scaleY(if (focused) 1.04f else 1f).setDuration(120).start()
                }
            }
            if (found != null) {
                val icon = ImageView(this).apply { setImageDrawable(found.loadIcon(packageManager)); scaleType = ImageView.ScaleType.FIT_CENTER }
                card.addView(icon, LinearLayout.LayoutParams(dp(42), dp(42)))
            } else {
                card.addView(TextView(this).apply {
                    text = service.take(1); textSize = sp(21); typeface = Fontes.corpoForte(this); setTextColor(Color.WHITE); gravity = Gravity.CENTER
                    background = rounded(if (service == "Netflix") Color.rgb(190, 25, 45) else if (service == "Globoplay") azul else Tema.AZUL, dp(9))
                }, LinearLayout.LayoutParams(dp(42), dp(42)))
            }
            val copy = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(10), 0, 0, 0) }
            copy.addView(TextView(this).apply { text = service; textSize = sp(14); typeface = Fontes.corpoForte(this); setTextColor(white) })
            copy.addView(TextView(this).apply { text = if (found != null) "ABRIR NA TV" else "INSTALAR NA TV"; textSize = sp(9); letterSpacing = 0.06f; setTextColor(muted); setPadding(0, dp(3), 0, 0) })
            card.addView(copy)
            streamingStrip.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(68)).apply { rightMargin = dp(10) })
        }
    }
    private fun launchHomeApp(service: String) {
        val tokens = when (service) {
            "YouTube" -> listOf("youtube")
            "Prime Video" -> listOf("prime video", "amazon video", "com.amazon.avod")
            "Globoplay" -> listOf("globoplay", "globo")
            "Netflix" -> listOf("netflix")
            else -> emptyList()
        }
        val matches = mutableListOf<android.content.pm.ResolveInfo>()
        listOf(Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER).forEach { category ->
            val queryIntent = Intent(Intent.ACTION_MAIN).addCategory(category)
            @Suppress("DEPRECATION")
            packageManager.queryIntentActivities(queryIntent, 0).forEach { info ->
                val haystack = "${info.loadLabel(packageManager)} ${info.activityInfo.packageName}".lowercase()
                if (tokens.any(haystack::contains) && matches.none { it.activityInfo.packageName == info.activityInfo.packageName }) {
                    matches.add(info)
                }
            }
        }
        val target = matches.firstOrNull()
        if (target == null) {
            Toast.makeText(this, "$service não está instalado nesta TV.", Toast.LENGTH_LONG).show()
            return
        }
        try {
            val launch = Intent(Intent.ACTION_MAIN).apply {
                component = android.content.ComponentName(target.activityInfo.packageName, target.activityInfo.name)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(launch)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "Não consegui abrir $service. Tente novamente.", Toast.LENGTH_LONG).show()
        }
    }

    private fun bordered(color: Int, focused: Boolean) = GradientDrawable().apply {
        setColor(color); cornerRadius = dp(12).toFloat(); setStroke(dp(if (focused) 2 else 1), if (focused) destaque else Tema.BORDA)
    }
    private fun renderCategories() {
        val data = catalog ?: return
        categoryStrip.removeAllViews()
        addCategoryChip("Todos", "", data.channels.size)
        val inCountry = if (selectedCountry == "ALL") data.channels else data.channels.filter { it.country == selectedCountry }
        val counts = inCountry.flatMap { it.categories }.groupingBy { it }.eachCount()
        data.categories.filter { counts.containsKey(it.id) }.forEach { category -> addCategoryChip(category.name, category.id, counts[category.id] ?: 0) }
    }
    private fun addCategoryChip(label: String, id: String, count: Int) {
        val active = selectedCategory == id
        val chip = TextView(this).apply {
            text = "$label  $count"
            textSize = sp(14)
            typeface = Fontes.medio(this)
            setTextColor(if (active) Color.WHITE else muted)
            gravity = Gravity.CENTER
            isFocusable = true
            background = rounded(if (active) azul else panel, dp(22))
            setPadding(dp(16), 0, dp(16), 0)
            setOnClickListener { selectedCategory = id; renderCategories(); renderChannels() }
            onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
                if (focused && !active) view.background = rounded(Tema.SUPERFICIE_ALTA, dp(22))
                else view.background = rounded(if (active) azul else panel, dp(22))
            }
        }
        categoryStrip.addView(chip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(38)).apply { rightMargin = dp(8) })
    }
    private fun renderChannels() {
        val data = catalog ?: return
        val filtered = data.channels.asSequence()
            .filter { selectedCountry == "ALL" || it.country == selectedCountry }
            .filter { selectedCategory.isBlank() || selectedCategory in it.categories }
            .filter { query.isBlank() || it.name.contains(query, true) || it.countryName.contains(query, true) }
            .toList()
        channelAdapter.submit(filtered)
        countLabel.text = "${filtered.size} canais"
        statusLabel.text = if (filtered.isEmpty()) "Nenhum canal encontrado para este filtro." else ""
        statusLabel.visibility = if (filtered.isEmpty()) View.VISIBLE else View.GONE
    }
    private fun columns(): Int {
        val widthDp = (resources.displayMetrics.widthPixels / resources.displayMetrics.density).toInt()
        return ((widthDp - 80) / 178).coerceIn(2, 7)
    }
    private fun playChannel(channel: TvChannel) {
        val dialog = Dialog(this, android.R.style.Theme_Black_NoTitleBar_Fullscreen)
        val layout = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        val video = VideoView(this)
        layout.addView(video, FrameLayout.LayoutParams(-1, -1))
        val top = LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(20), dp(10), dp(20), dp(10))
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(0xDD000000.toInt(), Color.TRANSPARENT))
        }
        val close = TextView(this).apply { text = "‹  VOLTAR"; textSize = sp(16); setTextColor(white); isFocusable = true; setPadding(dp(10), dp(8), dp(18), dp(8)); setOnClickListener { dialog.dismiss() } }
        top.addView(close)
        top.addView(TextView(this).apply { text = "${channel.flag}  ${channel.name}"; textSize = sp(18); typeface = Fontes.corpoForte(this); setTextColor(white); setPadding(dp(18), 0, 0, 0) })
        layout.addView(top, FrameLayout.LayoutParams(-1, dp(70), Gravity.TOP))
        val progress = ProgressBar(this).apply { isIndeterminate = true }
        layout.addView(progress, FrameLayout.LayoutParams(dp(56), dp(56), Gravity.CENTER))
        // A casa assina tambem aqui: a gata e o venure.com.br acompanham
        // o canal num selo discreto, que nao tapa a imagem.
        val selo = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(10), dp(6), dp(14), dp(6))
            background = rounded(0x660F1C36, dp(16))
            alpha = 0.85f
        }
        selo.addView(ImageView(this).apply {
            setImageResource(R.drawable.menininha)
            scaleType = ImageView.ScaleType.FIT_CENTER
            contentDescription = "Menininha TV"
        }, LinearLayout.LayoutParams(dp(24), dp(38)))
        selo.addView(TextView(this).apply {
            text = Tema.RODAPE
            textSize = sp(12)
            letterSpacing = 0.06f
            setTextColor(Tema.TEXTO)
            setPadding(dp(8), 0, 0, 0)
        })
        layout.addView(
            selo,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM or Gravity.RIGHT,
            ).apply { rightMargin = dp(18); bottomMargin = dp(16) },
        )
        dialog.setContentView(layout)
        dialog.window?.setFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON, WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val headers = mutableMapOf<String, String>()
        if (channel.userAgent.isNotBlank()) headers["User-Agent"] = channel.userAgent
        if (channel.referrer.isNotBlank()) headers["Referer"] = channel.referrer
        video.setVideoURI(Uri.parse(channel.url), headers)
        video.setOnPreparedListener { player ->
            progress.visibility = View.GONE
            player.isLooping = false
            video.start()
            close.requestFocus()
        }
        video.setOnErrorListener { _, _, _ ->
            progress.visibility = View.GONE
            Toast.makeText(this, "Este canal está fora do ar no momento.", Toast.LENGTH_LONG).show()
            true
        }
        video.setMediaController(MediaController(this).apply { setAnchorView(video) })
        dialog.setOnDismissListener { video.stopPlayback() }
        dialog.show()
        dialog.window?.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    }
    /** Mostra uma tela e aplica a fonte Inter aos textos que nao definiram a sua. */
    private fun mostrarTela(view: View) {
        Fontes.aplicarCorpo(view)
        setContentView(view)
    }
    private fun rounded(color: Int, radius: Int): GradientDrawable = GradientDrawable().apply {
        setColor(color); cornerRadius = radius.toFloat()
    }
    private val layoutScale: Float by lazy {
        val heightDp = (resources.displayMetrics.heightPixels / resources.displayMetrics.density).toInt()
        when {
            heightDp < 400 -> 0.72f
            heightDp < 500 -> 0.82f
            heightDp < 600 -> 0.90f
            else -> 1f
        }
    }
    private fun dp(value: Int): Int = (value * resources.displayMetrics.density * layoutScale).toInt()
    private fun sp(value: Int): Float = value * layoutScale
    private inner class ChannelAdapter(private val onClick: (TvChannel) -> Unit) : RecyclerView.Adapter<ChannelAdapter.Holder>() {
        private var items: List<TvChannel> = emptyList()
        fun submit(list: List<TvChannel>) { items = list; notifyDataSetChanged() }
        override fun getItemCount() = items.size
        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
            val card = LinearLayout(parent.context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                isFocusable = true
                isFocusableInTouchMode = false
                background = bordered(panel, false)
                setPadding(dp(12), dp(10), dp(12), dp(10))
                clipToOutline = true
            }
            val logo = ImageView(parent.context).apply { scaleType = ImageView.ScaleType.FIT_CENTER; contentDescription = null }
            card.addView(logo, LinearLayout.LayoutParams(dp(82), dp(72)))
            val text = LinearLayout(parent.context).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(12), 0, 0, 0) }
            val name = TextView(parent.context).apply { textSize = sp(15); typeface = Fontes.medio(this); setTextColor(white); maxLines = 2; ellipsize = android.text.TextUtils.TruncateAt.END }
            val country = TextView(parent.context).apply { textSize = sp(11); setTextColor(muted); maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END; setPadding(0, dp(5), 0, 0) }
            text.addView(name); text.addView(country)
            card.addView(text, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
            card.layoutParams = RecyclerView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(96)).apply { setMargins(dp(5), dp(5), dp(5), dp(5)) }
            card.onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
                view.animate().scaleX(if (focused) 1.045f else 1f).scaleY(if (focused) 1.045f else 1f).setDuration(130).start()
                (view.background as? GradientDrawable)?.setStroke(dp(2), if (focused) destaque else Color.TRANSPARENT)
                view.elevation = dp(if (focused) 12 else 1).toFloat()
            }
            return Holder(card, logo, name, country)
        }
        override fun onBindViewHolder(holder: Holder, position: Int) {
            val item = items[position]
            holder.name.text = item.name
            holder.place.text = listOf(item.flag, item.countryName, item.quality).filter { it.isNotBlank() }.joinToString("  ·  ")
            holder.logo.setImageDrawable(null)
            holder.logo.tag = item.logo
            if (item.logo.isBlank()) {
                holder.logo.setImageResource(R.drawable.menininha)
                holder.logo.alpha = 0.75f
            } else {
                holder.logo.alpha = 1f
                logoCache.get(item.logo)?.let { holder.logo.setImageBitmap(it) } ?: imageExecutor.execute {
                    try {
                        val connection = URL(item.logo).openConnection() as HttpURLConnection
                        connection.connectTimeout = 8_000
                        connection.readTimeout = 8_000
                        connection.setRequestProperty("User-Agent", "MenininhaTV/1.0")
                        val bitmap = connection.inputStream.use { BitmapFactory.decodeStream(it) }
                        connection.disconnect()
                        if (bitmap != null) {
                            logoCache.put(item.logo, bitmap)
                            runOnUiThread { if (holder.logo.tag == item.logo) holder.logo.setImageBitmap(bitmap) }
                        }
                    } catch (_: Exception) { }
                }
            }
            holder.itemView.contentDescription = "${item.name}, ${item.countryName}. Pressione OK para assistir."
            holder.itemView.setOnClickListener { onClick(item) }
            holder.itemView.setOnFocusChangeListener { view, focused ->
                view.animate().scaleX(if (focused) 1.045f else 1f).scaleY(if (focused) 1.045f else 1f).setDuration(130).start()
                (view.background as? GradientDrawable)?.setStroke(dp(2), if (focused) destaque else Color.TRANSPARENT)
                view.elevation = dp(if (focused) 12 else 1).toFloat()
            }
        }
        private fun bordered(color: Int, focused: Boolean) = GradientDrawable().apply {
            setColor(color); cornerRadius = dp(12).toFloat(); setStroke(dp(2), if (focused) destaque else Color.TRANSPARENT)
        }
        inner class Holder(view: View, val logo: ImageView, val name: TextView, val place: TextView) : RecyclerView.ViewHolder(view)
    }
}
/** Fundo desenhado localmente: placas e circuitos sutis, sem imagens externas ou internet. */
private class TechBackdropView(context: android.content.Context) : View(context) {
    private val density = resources.displayMetrics.density
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private var phase = 0f
    private val motion = ValueAnimator.ofFloat(0f, 1f).apply {
        duration = 5200L
        repeatCount = ValueAnimator.INFINITE
        addUpdateListener { phase = it.animatedValue as Float; invalidate() }
    }
    init { setBackgroundColor(Tema.FUNDO); motion.start() }
    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat(); val h = height.toFloat()
        canvas.drawColor(Tema.FUNDO)
        fill.shader = android.graphics.LinearGradient(0f, 0f, w, h,
            intArrayOf(Color.rgb(15, 28, 54), Color.rgb(22, 38, 72), Color.rgb(27, 43, 79)), null, android.graphics.Shader.TileMode.CLAMP)
        canvas.drawRect(0f, 0f, w, h, fill); fill.shader = null
        // Luzes difusas nas bordas deixam o conteúdo central limpo e legível.
        fill.color = 0x183F88B9
        canvas.drawCircle(w * .96f, h * .52f, w * .22f, fill)
        fill.color = 0x14E83770
        canvas.drawCircle(w * .04f, h * .78f, w * .17f, fill)
        val m = 22f * density
        line.color = 0x344A9BC4; line.strokeWidth = 1.35f * density
        val traces = listOf(
            floatArrayOf(0f, h*.22f, m*1.5f, h*.22f, m*1.5f, h*.27f, m*3.5f, h*.27f),
            floatArrayOf(w, h*.19f, w-m*1.5f, h*.19f, w-m*1.5f, h*.24f, w-m*4.0f, h*.24f),
            floatArrayOf(0f, h*.68f, m*1.7f, h*.68f, m*1.7f, h*.63f, m*4.0f, h*.63f),
            floatArrayOf(w, h*.72f, w-m*1.8f, h*.72f, w-m*1.8f, h*.66f, w-m*4.1f, h*.66f),
            floatArrayOf(w*.18f, 0f, w*.18f, m, w*.22f, m, w*.22f, m*2.2f),
            floatArrayOf(w*.78f, h, w*.78f, h-m, w*.74f, h-m, w*.74f, h-m*2.2f)
        )
        traces.forEach { t ->
            val p = Path().apply { moveTo(t[0],t[1]); lineTo(t[2],t[3]); lineTo(t[4],t[5]); lineTo(t[6],t[7]) }
            canvas.drawPath(p, line)
            fill.color = 0x774DABD2
            canvas.drawCircle(t[6], t[7], 2.1f*density, fill)
        }
        // Microchip estilizado como marca d'água do processador Venure IA.
        val cx = w * .90f; val cy = h * .46f; val cw = 74f*density; val ch = 64f*density
        line.color = 0x303D9DCB; line.strokeWidth = 1.2f*density
        for (i in -2..2) {
            val offset = i * 10f*density
            canvas.drawLine(cx-cw/2-10*density, cy+offset, cx-cw/2, cy+offset, line)
            canvas.drawLine(cx+cw/2, cy+offset, cx+cw/2+10*density, cy+offset, line)
            canvas.drawLine(cx+offset, cy-ch/2-10*density, cx+offset, cy-ch/2, line)
            canvas.drawLine(cx+offset, cy+ch/2, cx+offset, cy+ch/2+10*density, line)
        }
        fill.color = 0x192A5270
        val rect = android.graphics.RectF(cx-cw/2, cy-ch/2, cx+cw/2, cy+ch/2)
        canvas.drawRoundRect(rect, 9*density, 9*density, fill)
        line.color = 0x5554B9E7; line.strokeWidth = 1.2f*density
        canvas.drawRoundRect(rect, 9*density, 9*density, line)
        fill.color = 0x6B9BD1E8; fill.textAlign = Paint.Align.CENTER; fill.typeface = Fontes.negrito(context)
        fill.textSize = 8f*density
        canvas.drawText("VENURE", cx, cy-2*density, fill)
        canvas.drawText("IA", cx, cy+10*density, fill)
        // Pulso viajando no circuito para sugerir atividade sem distrair da programação.
        val px = m*1.5f + (w-m*3f)*phase
        fill.color = 0xA05AD8FF.toInt()
        canvas.drawCircle(px, h*.22f, (2.4f + 1.2f*kotlin.math.sin(phase.toDouble()*Math.PI*2).toFloat())*density, fill)
    }
    override fun onDetachedFromWindow() { motion.cancel(); super.onDetachedFromWindow() }
}
/** Fogos curtos, desenhados no aparelho para abrir o app sem depender de internet. */
private class FireworksView(context: android.content.Context) : View(context) {
    private val density = resources.displayMetrics.density
    private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private var seconds = 0f
    private val bursts = listOf(
        Burst(.16f, .26f, .15f, Color.rgb(210, 220, 90)),
        Burst(.36f, .18f, .95f, Color.rgb(36, 70, 216)),
        Burst(.51f, .34f, 1.78f, Color.rgb(174, 184, 196)),
        Burst(.68f, .20f, 2.62f, Color.rgb(243, 245, 241)),
        Burst(.84f, .31f, 3.46f, Color.rgb(210, 220, 90)),
        Burst(.27f, .46f, 4.28f, Color.rgb(123, 147, 255)),
    )
    private val animation = ValueAnimator.ofFloat(0f, 5.6f).apply {
        duration = 5600L
        addUpdateListener { seconds = it.animatedValue as Float; invalidate() }
    }

    init { animation.start() }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat(); val h = height.toFloat()
        bursts.forEachIndexed { burstIndex, burst ->
            val age = seconds - burst.start
            if (age < 0f || age > 1.65f) return@forEachIndexed
            val cx = w * burst.x; val cy = h * burst.y
            val fade = (1f - age / 1.65f).coerceIn(0f, 1f)
            // Foguete subindo antes da explosão.
            if (age < .24f) {
                val rise = (age / .24f).coerceIn(0f, 1f)
                stroke.color = Color.argb((180 * fade).toInt(), 255, 228, 175)
                stroke.strokeWidth = 2.4f * density
                canvas.drawLine(cx, h * .82f, cx, h * (.82f - .82f * rise), stroke)
            }
            val growth = (age.coerceAtMost(1.0f) * 178f * density)
            for (ray in 0 until 58) {
                val angle = (Math.PI * 2.0 * ray / 58.0) + burstIndex * .13
                val jitter = (0.78 + ((ray * 37 + burstIndex * 19) % 23) / 52.0).toFloat()
                val distance = growth * jitter
                val gravity = age * age * 48f * density
                val x = cx + kotlin.math.cos(angle).toFloat() * distance
                val y = cy + kotlin.math.sin(angle).toFloat() * distance + gravity
                val tailDistance = distance - (7f + 3f * kotlin.math.sin(ray.toDouble()).toFloat()) * density
                val tailX = cx + kotlin.math.cos(angle).toFloat() * tailDistance
                val tailY = cy + kotlin.math.sin(angle).toFloat() * tailDistance + gravity * .93f
                val alpha = (255f * fade * (if (ray % 5 == 0) .78f else .48f)).toInt().coerceIn(0, 255)
                stroke.color = Color.argb(alpha / 3, Color.red(burst.color), Color.green(burst.color), Color.blue(burst.color))
                stroke.strokeWidth = 4.2f * density
                canvas.drawLine(tailX, tailY, x, y, stroke)
                stroke.color = Color.argb(alpha, Color.red(burst.color), Color.green(burst.color), Color.blue(burst.color))
                stroke.strokeWidth = if (ray % 4 == 0) 1.8f * density else 1.1f * density
                canvas.drawLine(tailX, tailY, x, y, stroke)
                fill.color = Color.argb(alpha, 255, 239, 205)
                canvas.drawCircle(x, y, (if (ray % 7 == 0) 2.1f else 1.15f) * density, fill)
            }
            fill.color = Color.argb((160 * fade).toInt(), Color.red(burst.color), Color.green(burst.color), Color.blue(burst.color))
            canvas.drawCircle(cx, cy, (4f + (1f - fade) * 5f) * density, fill)
        }
    }

    override fun onDetachedFromWindow() { animation.cancel(); super.onDetachedFromWindow() }
    private data class Burst(val x: Float, val y: Float, val start: Float, val color: Int)
}



