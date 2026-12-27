import sharp from 'sharp'

// The two painted sides of MRM-2 use Pirs lettering in the JSC
// assembly. Reuse the unused Poisk patch below the docking interface
// for distant views and for clients without the close-up sheet.
export async function poisk(image){
  const {width,height}=await sharp(image).metadata()
  if(width!==1024||height!==1024)throw Error('MRM-2 layout changed')
  const input=await sharp(image).extract({left:282,top:924,width:146,height:38})
    .resize(114,37,{fit:'fill'}).png().toBuffer()
  // The area above the open hoop is blanketed over in ISS074-E-0619960.
  // The opposite side of this sheet has the same seam with the lid on.
  const cover=await sharp(image).extract({left:226,top:258,width:78,height:80}).png().toBuffer()
  return sharp(image).composite([{input,left:71,top:290},{input,left:546,top:290},
    {input:cover,left:720,top:258}]).png().toBuffer()
}
