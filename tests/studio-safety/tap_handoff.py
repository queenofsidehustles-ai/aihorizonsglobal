from t import *
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (True,False):
        x=P(b,phone,seed(),hash='#ready')
        p=x.p
        p.set_default_timeout(18000)
        p.wait_for_selector('.rd-find')
        p.reload()
        p.wait_for_selector('.rd-find')
        p.wait_for_selector('#dmHint')
        assert p.evaluate("""()=>['dmHint'].every(id=>{const a=document.getElementById(id).getBoundingClientRect(),b=document.querySelector('.rd-find').getBoundingClientRect();return a.bottom<=b.top||b.bottom<=a.top||a.right<=b.left||b.right<=a.left})""")
        p.screenshot(path='/tmp/dock'+str(phone)+'.png')
        p.click('.rd-card[href="#ready/coffee-run"]')
        p.wait_for_selector('.tg-chat')
        assert p.is_visible('.rd-mix')
        assert p.locator('.rd-mix').bounding_box()['y']<p.locator('.tg-random').bounding_box()['y']
        assert '62¢' not in p.inner_text('#rdBox')
        p.click('.tg-change summary')
        assert p.is_visible('.tg-change a') and '#ready/coffee-run' in p.url
        p.click('.tg-random')
        scene=p.inner_text('.rd-mix')
        p.reload()
        p.wait_for_selector('.tg-chat')
        assert p.text_content('.rd-mix')==scene
        # Manual styling is saved and collapsed, including after a refresh.
        p.locator('.fin-d summary').click()
        p.locator('.fin #fin_lips').select_option('Classic red lips')
        p.locator('.fin-d button',has_text='💛 Save').click()
        p.get_by_text('Your look is saved ✓',exact=True).first.wait_for()
        assert not p.locator('.fin #fin_lips').count()
        p.reload()
        p.locator('.fin button',has_text='Edit saved look').click()
        p.locator('.fin-d summary').click()
        assert p.locator('.fin #fin_lips').input_value()=='Classic red lips'
        p.locator('.fin-d button',has_text='💛 Save').click()
        p.locator('.fin button',has_text='Edit saved look').wait_for()
        p.locator('.fin button',has_text='Edit saved look').click()
        p.get_by_role('button',name='Change lips').click()
        p.locator('.fin #fin_lips').select_option('Nude gloss')
        p.locator('.fin button',has_text='Edit saved look').wait_for()
        p.locator('.fin button',has_text='Edit saved look').click()
        p.get_by_role('button',name='Change lips').click()
        assert p.locator('.fin #fin_lips').input_value()=='Nude gloss'
        assert p.locator('.tg-methods button').first.inner_text().startswith('Make this look')
        assert p.locator('.tg-methods button').nth(1).inner_text()=='Create in ChatGPT'
        assert p.locator('[aria-label="Edit Scene"]').evaluate("""b=>{const r=document.createRange();r.selectNodeContents(b);return r.getClientRects().length===1 && b.scrollWidth<=b.clientWidth+1}""")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        assert 'Coming soon' in p.locator('.tg-beta').inner_text()
        assert p.locator('button.tg-beta').count()==0
        assert not p.evaluate('DB.studio_requests?.length')
        p.click('.tg-chat')
        p.wait_for_selector('.gpt-guided[open]')
        assert not p.locator('.gpt-beta').count()
        assert '@Dreamcast' in p.locator('.gpt-guided').inner_text()
        p.wait_for_selector('.gpt-files a[href]')
        assert p.locator('.gpt-files a').count()==1
        assert 'image 1' in p.input_value('.vc-ov textarea')
        assert not p.locator('.gpt-saved[open]').count()
        up=p.locator('.gpt-return label').bounding_box()
        assert up['y']+up['height']<p.locator('.gpt-saved summary').bounding_box()['y']
        p.click('.gpt-saved summary')
        p.locator('.gpt-saved button[title]').first.click()
        assert p.get_by_text('Use this finished picture').is_visible()
        assert not x.starts()
        p.locator('.vc-ov button',has_text='Close').last.click()
        print('PASS refresh and one reference',phone)
        png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
        p.locator('.rd-look input[type=file]').first.set_input_files(dict(name='test.png',mimeType='image/png',buffer=png))
        p.wait_for_selector('.rd-look img[src^="data:"]')
        p.reload()
        p.wait_for_selector('.rd-look img[src^="data:"]')
        p.click('.tg-chat')
        p.wait_for_selector('.gpt-guided[open]')
        assert not p.locator('.gpt-beta').count()
        assert '@Dreamcast' in p.locator('.gpt-guided').inner_text()
        p.wait_for_selector('.gpt-files a[href]')
        assert p.locator('.gpt-files a').count()==2
        prompt=p.input_value('.vc-ov textarea')
        assert 'Image 2 is the outfit reference only' in prompt
        assert 'Do not use the clothes from image 1' in prompt
        assert 'The scene must not change the outfit' in prompt
        assert 'Nude gloss' in prompt and 'Classic red lips' not in prompt # her last choice, not the one before
        assert p.locator('.gpt-files a').nth(1).get_attribute('href')==p.locator('.rd-look img[src^="data:"]').get_attribute('src')
        assert not x.starts()
        assert 'priority over the reference' in prompt
        assert 'expected_environment test' in prompt
        p.evaluate("""()=>{let tries=0;window.imports=[];gptImport=async a=>{window.imports.push(a);return ++tries===1?{error:'transfer timed out'}:{ok:true,job_id:'testlook',creation_id:'testcreation',storage_verified:true,url:'data:image/png;base64,iVBORw0KGgo='}}}""")
        p.locator('.vc-ov input[type=file]').set_input_files(dict(name='test.png',mimeType='image/png',buffer=png))
        p.get_by_text('Retry this same picture',exact=True).wait_for()
        p.get_by_text('Retry this same picture',exact=True).click()
        p.wait_for_function("document.querySelector('.rd-go')?.innerText.includes('Film it')")
        assert p.evaluate("imports.length===2 && imports[0].import_id===imports[1].import_id")
        assert not x.starts() and not x.errs,x.errs
        print('PASS guided retry and verified return',phone)
        x.ctx.close()
    b.close()