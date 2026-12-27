export async function unpack(response){
  if(!response.ok)throw Error('頁面資料讀取失敗 '+response.status)
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip')))
}

// Metadata followed by three columnar streams. Deltas reset per stroke.
export function decode(buffer){
  const bytes=new DataView(buffer)
  const size=bytes.getUint32(0,true)
  const events=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)))
  const start=4+size,n=(buffer.byteLength-start)/7
  if(!Number.isInteger(n))throw Error('筆段資料長度不符')
  let i=0
  for(const glyph of Object.values(events)){
    for(const stroke of glyph.strokes){
      const values=stroke.events=new Uint32Array(stroke.count*3)
      let pixel=0,time=0
      for(let j=0;j<values.length;j+=3,i++){
        pixel=(pixel+bytes.getUint32(start+i*4,true))>>>0
        time=(time+bytes.getUint16(start+4*n+i*2,true))&65535
        values[j]=pixel
        values[j+1]=time
        values[j+2]=bytes.getUint8(start+6*n+i)
      }
    }
  }
  if(i!==n)throw Error('筆段數量不符')
  return events
}
