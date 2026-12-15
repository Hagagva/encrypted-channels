import assert from 'node:assert/strict'
import test from 'node:test'
import { parseM3U } from './m3u.js'

test('parses channel title, group, logo, and stream URL', () => {
  const playlist = `#EXTM3U
#EXTINF:-1 tvg-name="News" tvg-logo="https://cdn.example/logo.png" group-title="News",Daily News
https://stream.example/news.m3u8`

  assert.deepEqual(parseM3U(playlist), [{
    id: '0-https://stream.example/news.m3u8',
    name: 'Daily News',
    category: 'News',
    logo: 'https://cdn.example/logo.png',
    url: 'https://stream.example/news.m3u8',
  }])
})

test('resolves relative stream URLs against the playlist URL', () => {
  const playlist = `#EXTM3U
#EXTINF:-1,Local channel
../live/channel.m3u8`

  assert.equal(
    parseM3U(playlist, 'https://lists.example/path/playlist.m3u')[0].url,
    'https://lists.example/live/channel.m3u8'
  )
})

test('ignores stream URLs with unsupported protocols', () => {
  const playlist = `#EXTM3U
#EXTINF:-1,Unsafe
javascript:alert(1)
#EXTINF:-1,Insecure
http://stream.example/insecure.m3u8
#EXTINF:-1,Allowed
https://stream.example/live.m3u8`

  assert.equal(parseM3U(playlist).length, 1)
  assert.equal(parseM3U(playlist)[0].name, 'Allowed')
})

test('accepts a UTF-8 BOM before the M3U header', () => {
  assert.equal(parseM3U('\uFEFF#EXTM3U\n#EXTINF:-1,News\nhttps://stream.example/news')[0].name, 'News')
})

test('rejects content without an M3U header', () => {
  assert.throws(() => parseM3U('https://stream.example/live.m3u8'), /ترويسة M3U/)
})
