import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader } from '@zxing/library'
import { Camera, CameraOff, ZoomIn } from 'lucide-react'
import { Button } from './ui'

/**
 * Scanner de código de barras usando la cámara del dispositivo.
 * Props:
 *   onScan(codigo) — se llama cuando detecta un código
 *   onError(msg)   — se llama si hay error de cámara
 *   active         — si false, detiene la cámara
 */
export default function Scanner({ onScan, onError, active = true }) {
  const videoRef  = useRef(null)
  const readerRef = useRef(null)
  const [cameras,    setCameras]    = useState([])
  const [camIndex,   setCamIndex]   = useState(0)
  const [scanning,   setScanning]   = useState(false)
  const [lastCode,   setLastCode]   = useState(null)
  const [permError,  setPermError]  = useState(false)

  useEffect(() => {
    readerRef.current = new BrowserMultiFormatReader()
    readerRef.current.listVideoInputDevices()
      .then(devices => {
        setCameras(devices)
        // Preferir cámara trasera
        const backIdx = devices.findIndex(d =>
          d.label.toLowerCase().includes('back') ||
          d.label.toLowerCase().includes('rear') ||
          d.label.toLowerCase().includes('trasera')
        )
        setCamIndex(backIdx >= 0 ? backIdx : 0)
      })
      .catch(() => setPermError(true))

    return () => {
      readerRef.current?.reset()
    }
  }, [])

  useEffect(() => {
    if (!active || !cameras.length || !videoRef.current) return

    const deviceId = cameras[camIndex]?.deviceId
    setScanning(true)

    readerRef.current.decodeFromVideoDevice(
      deviceId,
      videoRef.current,
      (result, err) => {
        if (result) {
          const code = result.getText()
          if (code !== lastCode) {
            setLastCode(code)
            onScan?.(code)
            // Reset lastCode después de 2s para permitir re-escanear
            setTimeout(() => setLastCode(null), 2000)
          }
        }
      }
    ).catch(e => {
      setPermError(true)
      onError?.('No se pudo acceder a la cámara: ' + e.message)
    })

    return () => {
      readerRef.current?.reset()
      setScanning(false)
    }
  }, [active, cameras, camIndex])

  if (permError) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-earth-50 rounded-2xl border-2 border-dashed border-earth-200">
        <CameraOff size={40} className="text-earth-400 mb-3" />
        <p className="font-display font-semibold text-earth-700 mb-1">Sin acceso a la cámara</p>
        <p className="text-sm text-earth-500 text-center mb-4">
          Permite el acceso a la cámara en tu navegador para escanear códigos.
        </p>
        <Button variant="secondary" size="sm" onClick={() => { setPermError(false) }}>
          Reintentar
        </Button>
      </div>
    )
  }

  return (
    <div className="relative rounded-2xl overflow-hidden bg-earth-900">
      {/* Video */}
      <video
        ref={videoRef}
        className="w-full aspect-[4/3] object-cover"
        playsInline
        muted
      />

      {/* Overlay con guía de escaneo */}
      <div className="absolute inset-0 flex items-center justify-center">
        {/* Marco de escaneo */}
        <div className="relative w-64 h-32">
          {/* Esquinas animadas */}
          {[
            'top-0 left-0 border-t-2 border-l-2 rounded-tl-lg',
            'top-0 right-0 border-t-2 border-r-2 rounded-tr-lg',
            'bottom-0 left-0 border-b-2 border-l-2 rounded-bl-lg',
            'bottom-0 right-0 border-b-2 border-r-2 rounded-br-lg',
          ].map((cls, i) => (
            <div key={i} className={`absolute w-6 h-6 border-bloom-400 ${cls}`} />
          ))}
          {/* Línea de escaneo animada */}
          <div className="absolute left-2 right-2 h-0.5 bg-bloom-400/80 shadow-[0_0_8px_2px_rgb(248_58_88/0.5)]"
               style={{ animation: 'scanLine 1.5s ease-in-out infinite', top: '50%' }} />
        </div>
      </div>

      {/* Barra inferior */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-earth-900/90 to-transparent px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${scanning ? 'bg-forest-400 animate-pulse' : 'bg-earth-500'}`} />
            <span className="text-xs text-earth-300 font-body">
              {scanning ? 'Escaneando...' : 'Iniciando cámara...'}
            </span>
          </div>

          {cameras.length > 1 && (
            <button
              onClick={() => setCamIndex(i => (i + 1) % cameras.length)}
              className="flex items-center gap-1.5 text-xs text-earth-300 hover:text-white transition-colors"
            >
              <Camera size={14} />
              Cambiar cámara
            </button>
          )}
        </div>

        {lastCode && (
          <div className="mt-2 px-3 py-1.5 rounded-lg bg-forest-500/80 backdrop-blur-sm">
            <p className="text-xs font-mono text-white truncate">✓ {lastCode}</p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes scanLine {
          0%, 100% { top: 20%; }
          50%       { top: 80%; }
        }
      `}</style>
    </div>
  )
}
