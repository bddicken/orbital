declare module 'draco3dgltf' {
  interface Decoder {
    createDecoderModule(): Promise<object>
  }
  const dependency: Decoder
  export default dependency
}
