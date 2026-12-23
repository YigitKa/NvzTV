(async () => { const f = (await S.app.source.newest('vod'))[0]; S.app.play(f, [f], 0); await new Promise(r => setTimeout(r, 2500)); return innerWidth + 'x' + innerHeight + ' ' + f.name; })()
