import { NextRequest, NextResponse } from "next/server";
export const runtime = "edge";
type Item = { name:string; category:string; color:string; season:string; brand:string; image?:string };
export async function POST(req:NextRequest) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return NextResponse.json({error:"Недопустимый источник запроса."},{status:403});
  const key=req.headers.get("X-OpenAI-Key")?.trim();
  if (!key || key.length>300 || !key.startsWith("sk-")) return NextResponse.json({error:"Введи действующий ключ OpenAI API."},{status:400});
  let input:{items?:Item[];occasion?:string;budget?:string;inspiration?:string};
  try { input=await req.json(); } catch { return NextResponse.json({error:"Неверные данные."},{status:400}); }
  if (!Array.isArray(input.items)||!input.items.length||input.items.length>10) return NextResponse.json({error:"Выбери от 1 до 10 вещей."},{status:400});
  const things=input.items.map((i,n)=>`${n+1}. ${String(i.name).slice(0,90)}, ${String(i.category).slice(0,40)}, цвет ${String(i.color).slice(0,40)}, сезон ${String(i.season).slice(0,40)}, бренд ${String(i.brand).slice(0,60)}`).join("\n");
  const prompt=`Ты персональный стилист. Вещи пользователя:\n${things}\nПовод: ${String(input.occasion||"повседневный").slice(0,70)}. Бюджет: ${String(input.budget||"средний").slice(0,70)}. Вдохновение: ${String(input.inspiration||"итальянские дома моды").slice(0,70)}. Предложи конкретный комплект из этих вещей, объясни цвета, пропорции и фактуры, как стилизовать, предложи 1–3 точных аксессуара (браслет, цепь на джинсы, ремень и пр.) в рамках бюджета. Через интернет проверь актуальные тенденции на текущую дату, опираясь на реальные публикации брендов: Prada, Gucci, Bottega Veneta, Armani, Fendi, Versace, Miu Miu, Stone Island, а также других релевантных домов. Упоминай лишь бренды, которые подходят этому комплекту. Не выдумывай цены, наличие и тренды. Если данных мало — скажи прямо. Ответ по-русски, 180–260 слов, с короткими разделами и ссылками на источники.`;
  const content:({type:"input_text";text:string}|{type:"input_image";image_url:string})[]=[{type:"input_text",text:prompt}];
  for(const item of input.items.slice(0,5)) if (typeof item.image==="string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(item.image) && item.image.length<1500000) content.push({type:"input_image",image_url:item.image});
  try {
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),85000);
    let res:Response;
    try { res=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Authorization":`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-5.4",tools:[{type:"web_search",search_context_size:"low"}],tool_choice:"required",input:[{role:"user",content}],max_output_tokens:1500}),signal:controller.signal}); } finally {clearTimeout(timer);}
    if(!res.ok) { const info=await res.json().catch(()=>({})) as {error?:{message?:string}}; return NextResponse.json({error:res.status===401?"Ключ не подошёл. Проверь доступ к API.":res.status===429?"Достигнут лимит API. Попробуй позже.":`Ошибка AI: ${info.error?.message?.slice(0,100)||res.status}`},{status:502}); }
    const data=await res.json() as {output?:Array<{type?:string;content?:Array<{type?:string;text?:string;annotations?:Array<{type?:string;url?:string;title?:string}>}>}>};
    const parts=(data.output||[]).filter(x=>x.type==="message").flatMap(x=>x.content||[]).filter(x=>x.type==="output_text");
    const text=parts.map(x=>x.text||"").join("\n").trim();
    const sources=[...new Map(parts.flatMap(x=>x.annotations||[]).filter(x=>x.type==="url_citation"&&x.url?.startsWith("https://")).map(x=>[x.url!,{title:x.title||new URL(x.url!).hostname,url:x.url!}])).values()].slice(0,6);
    if(!text) return NextResponse.json({error:"AI не вернул текст. Попробуй ещё раз."},{status:502});
    return NextResponse.json({text,sources},{headers:{"Cache-Control":"no-store"}});
  } catch { return NextResponse.json({error:"Нет ответа от AI. Попробуй позже."},{status:502}); }
}
