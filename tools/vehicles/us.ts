import type {Build} from '../interior/mesh'
import {pressureShell} from './crew-dragon'
import {nose} from './dragon-nose'
import {trunk} from './dragon-trunk'

export function dragon(b:Build) {
  pressureShell(b)
  nose(b)
  trunk(b)
}
