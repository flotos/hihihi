import { renderPng } from '/home/user/hihihi/lego/src/render/png.ts'
const [dir, out, views = 'front,iso,left'] = process.argv.slice(2)
await renderPng(dir + '/viewer.html', out, { views: views.split(','), width: 2200, height: 1900 })
