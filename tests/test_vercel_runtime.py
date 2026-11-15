"""Startup regression for Vercel's read-only code bundle and temporary demo data."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from build_vercel import prepare_assets
from runtime_config import database_path, is_vercel

ROOT=Path(__file__).resolve().parents[1]


class VercelRuntimeTests(unittest.TestCase):
    def test_cloud_database_is_outside_code_bundle(self):
        bundle=Path('/var/task')
        self.assertEqual(database_path(bundle,{'VERCEL':'1'}),Path('/tmp/mentora/mentora.sqlite3'))
        self.assertEqual(database_path(bundle,{}),bundle/'instance'/'mentora.sqlite3')
        self.assertEqual(database_path(bundle,{'VERCEL':'1','MENTORA_DATABASE':'/tmp/custom.sqlite3'}),Path('/tmp/custom.sqlite3'))
        self.assertTrue(is_vercel({'VERCEL':'1'}))
        self.assertFalse(is_vercel({'VERCEL':'0'}))

    def test_assets_keep_existing_static_urls(self):
        with tempfile.TemporaryDirectory() as root:
            root=Path(root)
            (root/'static'/'images').mkdir(parents=True)
            (root/'static'/'style.css').write_text('body{color:green}')
            (root/'static'/'images'/'test.png').write_bytes(b'demo-image')
            target=prepare_assets(root)
            self.assertEqual((target/'style.css').read_text(),'body{color:green}')
            self.assertEqual((target/'images'/'test.png').read_bytes(),b'demo-image')
            (root/'static'/'style.css').write_text('body{color:yellow}')
            self.assertEqual((prepare_assets(root)/'style.css').read_text(),'body{color:yellow}')

    def test_import_and_student_flow_with_read_only_project(self):
        with tempfile.TemporaryDirectory() as scratch:
            environment=os.environ.copy()
            environment.update(VERCEL='1',MENTORA_DATABASE=str(Path(scratch)/'demo.sqlite3'),FLASK_SECRET_KEY='test-only-key-for-isolated-process')
            for name in ('MENTORA_SMTP_HOST','MENTORA_SMTP_USERNAME','MENTORA_SMTP_PASSWORD'):
                environment.pop(name,None)
            program=r'''
import errno,json
from pathlib import Path
from unittest.mock import patch
root=Path.cwd()
original=Path.mkdir
writes=[]
def read_only_code(self,*args,**kwargs):
    if self.resolve().is_relative_to(root):
        raise OSError(errno.EROFS,'Read-only file system',str(self))
    writes.append(str(self))
    return original(self,*args,**kwargs)
with patch.object(Path,'mkdir',read_only_code):
    import app as web
    assert web.IS_VERCEL
    assert not web.DATABASE_PATH.is_relative_to(root)
    web.init_db()
    with web.db() as c:
        assert c.execute("SELECT COUNT(*) FROM users WHERE role='teacher'").fetchone()[0]==8
    with web.app.test_client() as client:
        page=client.get('/',base_url='https://localhost')
        assert page.status_code==200 and b'Demo deployment' in page.data
        assert client.get('/matching-method',base_url='https://localhost').status_code==200
        client.post('/auth/start',data={'email':'vercel-test@example.invalid','role':'student'},base_url='https://localhost')
        with client.session_transaction(base_url='https://localhost') as state:
            code=state['demo_otp']
        assert client.post('/auth/verify',data={'otp':code},base_url='https://localhost').status_code==302
        response=client.post('/profile/student',data={'name':'Deployment test','subjects':'Mathematics','availability':'Monday evening','budget_max':'500','teacher_gender':'any'},base_url='https://localhost')
        assert response.status_code==302
        listing=client.get('/tutors',base_url='https://localhost')
        assert listing.status_code==200
        assert listing.data.count(b'data-reveal')==8
        assert b'Logistic Regression active' in listing.data
    print(json.dumps({'startup':'ok','student_profile':'ok','demo_tutors':8,'writes_inside_project':0}))
'''
            result=subprocess.run([sys.executable,'-c',program],cwd=ROOT,env=environment,capture_output=True,text=True,timeout=60)
            self.assertEqual(result.returncode,0,result.stderr+result.stdout)
            self.assertIn('"writes_inside_project": 0',result.stdout)


if __name__=='__main__':
    unittest.main()
