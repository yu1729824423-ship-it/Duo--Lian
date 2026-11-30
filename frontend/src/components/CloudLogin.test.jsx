// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../lib/i18n.js'

const signUp = vi.fn()
const signIn = vi.fn()
vi.mock('../lib/cloud-account.jsx', () => ({
  cloudSignUp: (...a) => signUp(...a),
  cloudSignIn: (...a) => signIn(...a),
  cloudReset: vi.fn(async () => ({ ok: true })),
  cloudSignOut: vi.fn(),
  cloudUpdatePassword: vi.fn(async () => ({ ok: true })),
  cloudSyncStatus: () => 'idle',
  subscribeCloudSync: () => () => {},
}))
vi.mock('../lib/supabase-client.js', () => ({ cloudOn: () => true, emailRedirect: () => 'https://opengym-jianshen.vercel.app/#/home' }))

import CloudLogin from './CloudLogin.jsx'

function render(ui) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const root = createRoot(el)
  act(() => root.render(ui))
  return {
    el,
    unmount() { act(() => root.unmount()); el.remove() },
  }
}
const click = async (el, text) => {
  const btn = [...el.querySelectorAll('button')].find(b => b.textContent.includes(text))
  await act(async () => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
}
const type = (el, placeholder, value) => {
  const input = el.querySelector(`input[placeholder="${placeholder}"]`)
  const proto = input.type === 'email' ? HTMLInputElement.prototype : HTMLInputElement.prototype
  const set = Object.getOwnPropertyDescriptor(proto, 'value').set
  act(() => { set.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })) })
}

afterEach(() => { signUp.mockReset(); signIn.mockReset(); document.body.innerHTML = '' })

describe('cloud login', () => {
  it('says to check email when the account still needs confirming', async () => {
    await setLang('zh')
    signUp.mockResolvedValue({ pending: true })
    const view = render(<CloudLogin />)
    await click(view.el, '没有账号')
    type(view.el, '邮箱', 'li@example.com')
    type(view.el, '密码', 'secret1')
    await click(view.el, '注册')
    expect(view.el.textContent).toContain('请查收邮件并确认账号')
    expect(signUp).toHaveBeenCalledWith('li@example.com', 'secret1')
    view.unmount()
    await setLang('en')
  })

  it('shows a wrong password in Chinese', async () => {
    await setLang('zh')
    signIn.mockResolvedValue({ error: '邮箱或密码不正确。' })
    const view = render(<CloudLogin />)
    type(view.el, '邮箱', 'li@example.com')
    type(view.el, '密码', 'nope12')
    await click(view.el, '登录')
    expect(view.el.textContent).toContain('邮箱或密码不正确')
    view.unmount()
    await setLang('en')
  })
})
