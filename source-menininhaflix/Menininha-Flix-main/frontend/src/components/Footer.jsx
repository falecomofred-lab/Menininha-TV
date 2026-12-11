export default function Footer() {
  return (
    <footer className="border-t border-white/10 mt-12 px-4 md:px-10 py-8 text-sm text-gray-400">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-netflix-red font-bold text-lg mb-1">Menininha TV</p>
          <p>Televisao brasileira ao vivo. 🇧🇷</p>
        </div>
        <div className="md:text-right">
          <a
            href="https://venure.com.br"
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-300 hover:text-netflix-red transition-colors font-medium"
          >
            venure.com.br
          </a>
          <p className="text-xs text-gray-500 mt-1">
            Canais via{' '}
            <a
              href="https://github.com/iptv-org/iptv"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gray-300 underline"
            >
              iptv-org
            </a>
          </p>
        </div>
      </div>
    </footer>
  )
}

