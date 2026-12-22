from t import *

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (True,False):
        db=seed()
        db['characters']=[C('c1','Ama'),C('c9','Nova')]
        v=dict(id='v1',user_id='u1',title='Coffee Run',category='Ready-made videos',character_id='c1',video_path='vv',created_at='2026-12-17')
        x=P(b,phone,db,hash='#ready',ls={'dc_guide_off':'1'})
        p=x.p
        p.set_default_timeout(12000)
        p.wait_for_selector('.rd-card')
        p.wait_for_timeout(600)
        assert p.locator('.tg-shelves summary:visible').count()==1
        assert not p.locator('#rdBox .rd-show[open]').count()
        assert 'Shop the Closet' not in p.inner_text('#rdBox')
        assert p.locator('.rd-card').count()==3
        assert not p.locator('.tg-cast').count()
        p.evaluate("v=>DB.shoot_list.push(v)",v)
        p.evaluate("location.hash='#home'")
        p.wait_for_selector('.rd-card',state='hidden')
        p.evaluate("location.hash='#ready'")
        p.locator('.tg-shelves summary',has_text='Recently created').wait_for()
        p.screenshot(path='/tmp/gallery'+str(phone)+'.png')
        assert x.ev("document.documentElement.scrollWidth<=innerWidth+1")
        p.locator('.tg-shelves summary',has_text='Recently created').click()
        p.wait_for_selector('.rd-show .rd-own')
        p.locator('.tg-shelves summary',has_text='Get inspired').click()
        p.locator('.rd-show .rd-own').first.wait_for(state='hidden')
        p.wait_for_selector('.tg-use')
        p.locator('.tg-shelves summary',has_text='Get inspired').click()
        p.fill('.rd-find','coffee')
        p.locator('.rd-card[href="#ready/coffee-run"]').click()
        p.wait_for_selector('.rd-go')
        p.locator('.tg-cast button',has_text='Ama').click()
        p.click('.tg-random')
        first=p.inner_text('.rd-mix')
        p.click('.tg-random')
        assert first!=p.inner_text('.rd-mix')
        assert 'Ama' in p.inner_text('.tg-review')
        assert p.locator('.rd-look button',has_text='Use my own outfit').first.is_visible()
        p.locator('.rd-look button',has_text='Shop the Closet').first.click()
        p.wait_for_selector('.rd-closet')
        p.click('#rdBox .ca-back')
        p.wait_for_selector('.rd-card')
        assert p.input_value('.rd-find')=='coffee'
        assert not x.starts() and not x.errs,x.errs
        print('PASS',phone,'character, collections, scene, styling and cost review')
        x.ctx.close()
    b.close()
