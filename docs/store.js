export function openRoom(database, room, seat, today) {
  const path = part => database + '/rooms/' + room + (part ? '/' + part : '') + '.json'
  async function call(part, options = {}) {
    const reply = await fetch(path(part), { cache: 'no-store', ...options })
    if (!reply.ok) {
      const message = reply.status === 412 ? '这一天已在另一台设备修改' :
        [401,403].includes(reply.status) ? '共享链接与数据库规则不匹配，请检查完整链接' : '暂时无法连接共享空间'
      throw Object.assign(new Error(message), { status: reply.status === 412 ? 409 : reply.status })
    }
    return reply
  }
  async function state() {
    const value = await (await call('state')).json()
    const days = Object.values(value?.days || {}).map(d => ({ ...d, spans: d.spans || [] }))
    const memories = Object.values(value?.memories || {}).map(m => ({ ...m, images: m.images || [] }))
    memories.sort((a,b) => b.day.localeCompare(a.day) || b.created.localeCompare(a.created))
    return {seat, members: 2, today: today(), end:'2028-06-30', days: days.filter(d => d.day >= today()), memories}
  }
  async function saveDay(d) {
    const part = 'state/days/' + seat + '_' + d.day
    const prior = await call(part, {headers:{'X-Firebase-ETag':'true'}})
    const current = await prior.json()
    if ((current?.rev || null) !== d.rev) throw Object.assign(new Error('这一天已在另一台设备修改'), { status: 409 })
    const record = { day:d.day, spans:d.spans, place:d.place, note:d.note, rev:crypto.randomUUID(), seat }
    await call(part, {method:'PUT', headers:{'If-Match':prior.headers.get('ETag'),'Content-Type':'application/json'},body:JSON.stringify(record)})
  }
  async function saveMemory(form) {
    const id = form.get('id'), files = form.getAll('images'), images = [], updates = {}
    for (const [i,file] of files.entries()) {
      if (file.size > 3 * 1024 * 1024 || files.length > 6) throw new Error('每张图片限 3 MB，每篇最多 6 张')
      const header = new Uint8Array(await file.slice(0,12).arrayBuffer())
      const mime = header[0]===255 && header[1]===216 ? 'image/jpeg' :
        header[0]===137 && header[1]===80 && header[2]===78 && header[3]===71 ? 'image/png' :
        String.fromCharCode(...header.slice(0,4))==='RIFF' && String.fromCharCode(...header.slice(8,12))==='WEBP' ? 'image/webp' : null
      if (!mime) throw new Error('请选择 JPG、PNG 或 WebP 图片')
      const bytes = new Uint8Array(await file.arrayBuffer()), chunks = []
      for (let j=0;j<bytes.length;j+=8192) chunks.push(String.fromCharCode(...bytes.subarray(j,j+8192)))
      const key = id + '_' + i
      updates['photos/' + key] = 'data:' + mime + ';base64,' + btoa(chunks.join(''))
      images.push(key)
    }
    updates['state/memories/' + id] = {id,seat,day:form.get('day'),body:form.get('body'),images,created:new Date().toISOString()}
    await call('', {method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(updates)})
  }
  async function photo(key) {
    const value = await (await call('photos/' + encodeURIComponent(key))).json()
    if (typeof value !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(value)) throw new Error('照片载入失败')
    return value
  }
  return {state,saveDay,saveMemory,photo}
}
