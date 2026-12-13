"""Generate editable Sculta sources, evaluate with strict topology checks, then process GLBs."""
import argparse, json, subprocess, os, re, tempfile, shutil
from pathlib import Path
import parts as P
from parts import ROOT
import vehicles as V
import field as F
import orbit as O

designs={
    "LNA-01":(F.orion,.2), "JOV-01":(F.base,1), "JOV-02":(F.juno,.2), "LNA-03":(F.mine,1),
    "PRX-01":(O.ark,10), "STN-01":(O.lab,1), "STN-02":(O.resort,10),
    'STN-03A':(V.transport,5), 'STN-03':(V.yard,5), 'LNA-02':(V.hub,1.5), 'LNA-02A':(V.shuttle,1),
}
def build(id,far,cache,raw):
    fn,scale=designs[id]
    P.start(id,scale,far)
    fn()
    if not far:
        from inspection import equip
        equip(id)
    key=id+('-low' if far else '')
    source=(cache if far else ROOT/'source')/(key+'.sculta')
    source.write_text('\n'.join(P.lines)+'\n')
    path=cache/(key+'.glb')
    prog=shutil.which('sculta') or str(Path.home()/'.local/bin/sculta')
    proc=subprocess.run([prog,'eval','--strict','--scene','--out',path,source],capture_output=True,text=True)
    log=proc.stdout+proc.stderr
    (cache/(key+'.log')).write_text(log)
    ok=log.count('WT=ok NM=0 B=0')
    if proc.returncode or ok!=len(P.meta):
        print(key,proc.returncode,ok,len(P.meta),log[-900:])
        raise RuntimeError('Sculta failed. See '+str(cache/(key+'.log')))
    print(key,ok,'watertight components',flush=True)
    if not raw:
        from bake import bake
        bake(path,id,far,cache)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('ids',nargs='*')
    parser.add_argument('--cache',type=Path,default=Path(tempfile.gettempdir())/'cosmodyn-build')
    parser.add_argument('--raw',action='store_true')
    parser.add_argument('--lod',choices=['all','high','low'],default='all')
    args=parser.parse_args()
    args.cache.mkdir(exist_ok=True,parents=True)
    for id in args.ids or designs:
        for far in (False,True):
            if args.lod=='all' or args.lod==('low' if far else 'high'): build(id,far,args.cache,args.raw)
