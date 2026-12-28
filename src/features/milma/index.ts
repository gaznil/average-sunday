import * as T from 'three/webgpu'
import type {Feature, Game} from '../../core/feature'
import {subtitles} from '../../core/settings'
import {talk} from '../../audio/talk'
import {characters} from '../../people/characters'
import {lines, type Topic} from '../../people/dialogue'
import {createPurse} from '../hotel/purse'
import {benches, buildBooth, freeSeat, pointAt, site, yaw} from './booth'
import {makeMenu, prices, type Stage} from './menu'
import {buildPeople, type Order} from './people'

const counter = pointAt(-.42, 0, 1.49)
const approach = pointAt(-.42, 0, 1.98)
const bench = pointAt(freeSeat.x, freeSeat.y, freeSeat.z)
const chair = pointAt(freeSeat.x, freeSeat.y, benches[1].z + .025)
const sellerGreeting = characters.milma.own.talk![0].replace('|', ' · ')
const radius = 45
let booth: ReturnType<typeof buildBooth>

function metrics(root: T.Object3D) {
  let triangles = 0, draws = 0
  root.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    draws++
    const copies = o instanceof T.InstancedMesh ? o.instanceMatrix.count : 1
    triangles += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3 * copies
  })
  return {draws, triangles}
}

function start(game: Game) {
  const people = buildPeople(game)
  const seller = people.crowd.at(-1)!
  let purse = createPurse()
  let stage: Stage = 'idle', order: Order | null = null, seated = false
  let nearCounter = false, nearSeat = false, nearby = true, activeVisuals = true
  let message = '', line = '', lineUntil = 0
  let refused = 0, calls = 0, lastTopic: Topic | null = null, bought = 0
  let time = 0, usedAt = 0, gossipAt = 0, gossip = 0, served = 0
  let animatedFor = 0
  const pelvis = new T.Vector3()
  const foot = () => !game.params.cam && game.state.ready && game.ride.phase === 'foot' && game.player.body.isEnabled()
  const available = () => foot() && !game.input.holds.size
  const choosing = () => stage === 'order' || stage === 'pay'
  const nearCost = metrics(booth.near), crowdCost = metrics(people.group), farCost = metrics(booth.far)

  function speak(who: typeof seller, topic: Topic, text: string) {
    calls++
    lastTopic = topic
    line = text
    lineUntil = time + 3.6
    void talk.say(who.id, text, 'kind', who.source)
  }

  function close() {
    stage = 'idle'
    order = null
    seated = false
    message = ''
    game.input.holds.delete('milma')
  }

  function prompt() {
    if (!available()) return
    if (stage === 'using') {
      close()
    } else if (stage === 'ready' && order) {
      if (nearSeat && !game.place(bench.x, bench.z, 180 - T.MathUtils.radToDeg(yaw))) return
      seated = nearSeat
      usedAt = time
      stage = 'using'
    } else if (nearCounter && stage === 'idle') {
      // Reopen the existing persisted purse whenever a transaction begins.
      purse = createPurse()
      game.input.holds.add('milma')
      stage = 'order'
      speak(seller, 'milma', sellerGreeting)
    }
  }

  const ui = makeMenu({
    prompt,
    select(item) {
      if (stage !== 'order') return
      order = item
      stage = 'pay'
    },
    pay(cash) {
      if (stage !== 'pay' || !order || !foot() || !nearCounter) return
      if (!cash) {
        speak(seller, 'cash', lines.cash[0][refused++ % 2])
        return
      }
      purse = createPurse()
      if (!purse.spend(prices[order])) {
        message = 'Too little cash'
        return
      }
      bought++
      stage = 'ready'
      message = ''
      game.input.holds.delete('milma')
      // Let the refusal finish if cash was offered immediately afterwards.
      if (lastTopic !== 'cash' || lineUntil < time + 1.8) speak(seller, 'milma', lines.milma[0][2 + served++ % 2])
    },
    close,
  })

  window.addEventListener('keydown', e => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.target instanceof HTMLElement && e.target.closest('input,textarea,[contenteditable=true]')) return
    const escape = (choosing() || stage === 'using' || stage === 'ready') && e.code === 'Escape'
    const interact = e.code === 'KeyE' && (choosing() ||
      (available() && (stage === 'ready' || stage === 'using' || (stage === 'idle' && nearCounter))))
    if (!interact && !escape) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (escape || choosing()) close()
    else prompt()
  }, true)

  return {
    update(dt: number, now: number) {
      const p = game.player.p
      const d2 = (p.x - site.x) ** 2 + (p.z - site.z) ** 2
      const eye = game.camera.position
      const visual = (game.params.cam ? (eye.x - site.x) ** 2 + (eye.z - site.z) ** 2 : d2) <= radius ** 2
      if (visual !== activeVisuals) {
        booth.near.visible = people.group.visible = activeVisuals = visual
        booth.far.visible = !visual
      }
      if (d2 > 100 && !visual && !nearby) return

      time = now
      if (d2 > 100) {
        if (nearby) {
          nearby = nearCounter = nearSeat = false
          close()
          ui.show('idle', null, 0, '', '', '')
        }
      } else {
        nearby = true
        const dx = p.x - counter.x, dz = p.z - counter.z
        const front = dx * Math.sin(yaw) + dz * Math.cos(yaw)
        nearCounter = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < 1.16 && front > -.24 && front < 1.28
        nearSeat = (p.x - bench.x) ** 2 + (p.z - bench.z) ** 2 < .72 ** 2
        const walking = Math.abs(game.input.forward) + Math.abs(game.input.right) > .05
        const away = d2 > 8 ** 2
        if (stage !== 'idle' && (!foot() || away || (choosing() && (!nearCounter || game.input.holds.size > 1)) ||
          (seated && (walking || !nearSeat)) || (!choosing() && game.input.holds.size > 0))) close()
        if (stage === 'using' && seated) {
          const actor = game.person
          actor.root.rotation.set(0, yaw, 0)
          actor.animate(0, {distance: 0, speed: 0, seat: 1})
          const hip = actor.root.getObjectByName('Bip01_Pelvis')
          if (hip) {
            hip.getWorldPosition(pelvis)
            actor.root.position.add(pelvis.subVectors(chair, pelvis))
            actor.root.position.y += .092
            actor.root.updateMatrixWorld(true)
          }
          game.camera.position.y -= .40
        }

        const hint = !available() ? '' : stage === 'using' ? 'E · Stop' : stage === 'ready'
          ? (nearSeat ? 'E · Sit and ' : 'E · ') + (order === 'tea' ? 'drink tea' : order === 'both' ? 'drink and smoke' : 'smoke')
          : stage === 'idle' && nearCounter ? 'E · Milma' : ''
        ui.show(stage, order, purse.balance, hint, message, subtitles() && now < lineUntil ? line : '')
        if (available() && !nearCounter && d2 < 7.5 ** 2 && (p.x - bench.x) ** 2 + (p.z - bench.z) ** 2 < 4.1 ** 2 &&
          now >= gossipAt && now >= lineUntil) {
          const speaker = people.crowd[[2, 3, 0, 1][gossip % 4]]
          speak(speaker, 'smoke', lines.smoke[0][gossip++ % 4])
          gossipAt = now + 16
        }
      }
      if (visual) {
        animatedFor += dt
        const using = stage === 'using' && (seated || game.player.speed < .20) ? order : null
        if (animatedFor >= 1 / 24 || using) {
          people.update(Math.min(.09, animatedFor), now, using, now - usedAt)
          animatedFor = 0
        }
      }
    },
    read() {
      return {stage, order, seated, nearCounter, nearSeat, balance: purse.balance, calls, lastTopic, refused, bought,
        visible: activeVisuals, draws: activeVisuals ? nearCost.draws + crowdCost.draws : farCost.draws,
        triangles: activeVisuals ? nearCost.triangles + crowdCost.triangles : farCost.triangles,
        approach: approach.toArray(), seat: bench.toArray()}
    },
  }
}
export default {
  build({look}, parts) {
    booth = buildBooth(look)
    parts.push({object: booth.group, colliders: booth.colliders})
  },
  start,
} satisfies Feature
