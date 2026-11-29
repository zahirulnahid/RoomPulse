<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class DeployHookTest extends TestCase
{
    use RefreshDatabase;

    public function test_hook_is_hidden_when_no_token_configured(): void
    {
        config(['roomstudy.deploy_token' => '']);
        $this->postJson('/api/deploy')->assertNotFound();
    }

    public function test_hook_rejects_wrong_token(): void
    {
        config(['roomstudy.deploy_token' => 'secret']);
        $this->postJson('/api/deploy', [], ['X-Deploy-Token' => 'nope'])->assertUnauthorized();
    }

    public function test_hook_runs_migrations_and_caches(): void
    {
        config(['roomstudy.deploy_token' => 'secret']);
        Artisan::spy();
        Artisan::shouldReceive('call')->andReturn(0);
        Artisan::shouldReceive('output')->andReturn('');

        $this->postJson('/api/deploy', [], ['X-Deploy-Token' => 'secret'])
            ->assertOk()->assertJson(['ok' => true])->assertJsonCount(5, 'steps');

        Artisan::shouldHaveReceived('call')->with('migrate', ['--force' => true]);
    }

    public function test_hook_works_as_browser_link(): void
    {
        config(['roomstudy.deploy_token' => 'secret']);
        Artisan::spy();
        Artisan::shouldReceive('call')->andReturn(0);
        Artisan::shouldReceive('output')->andReturn('');

        $this->get('/api/deploy?token=wrong')->assertUnauthorized();
        $this->get('/api/deploy?token=secret')->assertOk()->assertJson(['ok' => true]);
    }
}
