import {boot} from '../src/main'
import {setup as track} from './track'
import {setup as terrain} from './terrainLab'

if(import.meta.env.DEV)boot(location.pathname.endsWith('/terrain.html')?terrain:track)
