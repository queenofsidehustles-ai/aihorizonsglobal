# The pretend member who pays with credits. Shared by drama.py and story4.py.
from t import *
PR={'budget':3,'gpt':8,'pro':14,'veo':23,'ready':93,'picture_markup':1.5,'video_markup':1.5,'per_second':{'5':31},'character':{'budget':10,'gpt':25}}
class W(P): # a member who pays with credits
    bal=200
    def rt(s,r):
        if '/functions/v1/studio-make' in r.request.url and json.loads(r.request.post_data or '{}').get('action')=='wallet': return r.fulfill(json=dict(ok=True,on=True,balance=s.bal,packs=[],history=[],own_key_ok=False,prices=PR))
        return super().rt(r)
