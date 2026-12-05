declare module 'upng-js' {
  const UPNG: {
    encode(frames: ArrayBuffer[], width: number, height: number, colors: number): ArrayBuffer
    decode(buffer: ArrayBuffer): unknown
    toRGBA8(image: unknown): ArrayBuffer[]
  }
  export default UPNG
}
