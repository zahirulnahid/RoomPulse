@extends('layout')
@section('title', 'Sign in · RoomPulse')
@section('content')
<style>
  html{background:var(--page)}
  body{min-height:100vh;background-repeat:no-repeat;background:radial-gradient(60% 50% at 15% 0%,rgba(99,102,241,.22),transparent 70%),radial-gradient(50% 40% at 100% 10%,rgba(6,182,212,.18),transparent 70%),var(--page);background-attachment:fixed}
  .login{max-width:380px;margin:10vh auto 0;padding:30px 28px;border-radius:22px;box-shadow:0 20px 50px rgba(15,23,42,.10)}
  .login .logo{display:flex;align-items:center;gap:12px;margin-bottom:18px}
  .login .logo img{width:48px;height:48px;border-radius:14px;box-shadow:0 8px 20px rgba(79,70,229,.35)}
  .login h1{font-size:22px}
  .login input[type=email],.login input[type=password]{padding:10px 12px;border-radius:11px}
  .login .btn{padding:11px 14px;border-radius:11px;background:linear-gradient(135deg,#4f46e5,#0891b2)}
  .login-foot{text-align:center;color:var(--ink2);font-size:12.5px;margin-top:16px}
</style>
<div class="wrap">
  <form class="card login" method="post" action="{{ url('login') }}">
    @csrf
    <div class="logo">
      <img src="{{ asset('icons/logo.svg') }}" alt="">
      <div><h1>RoomPulse</h1><div class="sub">Explainable room sensing</div></div>
    </div>
    <label for="email">Email</label>
    <input id="email" type="email" name="email" value="{{ old('email') }}" required autofocus autocomplete="username">
    <label for="password">Password</label>
    <input id="password" type="password" name="password" required autocomplete="current-password">
    <label style="display:flex;gap:6px;align-items:center;margin-top:10px"><input type="checkbox" name="remember" style="width:auto;margin:0" checked> Keep me signed in</label>
    @error('email')<div class="err">{{ $message }}</div>@enderror
    <button class="btn" style="width:100%;margin-top:14px">Sign in</button>
    <div class="login-foot">Researcher access · data is anonymised</div>
  </form>
</div>
@endsection
