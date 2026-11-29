@extends('layout')
@section('title', 'Log in · Room Study')
@section('content')
<div class="wrap">
  <form class="card login" method="post" action="{{ url('login') }}">
    @csrf
    <h1>Room Study</h1>
    <div class="sub">Sensor data dashboard. Log in with your researcher account.</div>
    <label for="email">Email</label>
    <input id="email" type="email" name="email" value="{{ old('email') }}" required autofocus autocomplete="username">
    <label for="password">Password</label>
    <input id="password" type="password" name="password" required autocomplete="current-password">
    <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="remember" style="width:auto;margin:0"> Keep me logged in</label>
    @error('email')<div class="err">{{ $message }}</div>@enderror
    <button class="btn" style="width:100%;margin-top:12px">Log in</button>
  </form>
</div>
@endsection
