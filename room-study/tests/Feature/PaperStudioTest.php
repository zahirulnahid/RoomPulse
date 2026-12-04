<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class PaperStudioTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        File::deleteDirectory(storage_path('app/paper/ieee-paper'));
        parent::tearDown();
    }

    public function test_paper_studio_requires_auth_and_seeds_ieee_templates(): void
    {
        $this->getJson('/paper/files')->assertUnauthorized();

        $user = User::factory()->create();
        $res = $this->actingAs($user)->getJson('/paper/files')->assertOk();
        $paths = collect($res->json('files'))->pluck('path')->all();

        $this->assertContains('main.tex', $paths);
        $this->assertContains('references.bib', $paths);

        $tex = $this->actingAs($user)->getJson('/paper/file?path=main.tex')->assertOk()->json('content');
        $this->assertStringContainsString('\documentclass[conference]{IEEEtran}', $tex);
    }

    public function test_edit_create_upload_zip_and_pdf_flow(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);

        // Save edited text, verify it persists across re-listing (not overwritten by template), and reject path traversal
        $this->putJson('/paper/file', ['path' => 'main.tex', 'content' => "\\documentclass[conference]{IEEEtran}\n% custom edit\n"])->assertOk();
        $this->getJson('/paper/files')->assertOk();
        $this->assertStringContainsString('% custom edit', $this->getJson('/paper/file?path=main.tex')->assertOk()->json('content'));
        $this->putJson('/paper/file', ['path' => 'notes.tex', 'content' => '% test section'])->assertOk();
        $this->putJson('/paper/file', ['path' => '../.env', 'content' => 'bad'])->assertStatus(422);

        $this->postJson('/paper/create', ['path' => 'sections/eval.tex'])->assertCreated();
        $this->getJson('/paper/file?path=sections/eval.tex')->assertOk();

        // Upload figure image + reject executable PHP upload
        $img = UploadedFile::fake()->create('arch.png', 10, 'image/png');
        $this->postJson('/paper/upload', ['file' => $img])->assertCreated()->assertJson(['path' => 'figures/arch.png']);
        $this->get('/paper/asset?path=figures/arch.png')->assertOk();

        $bad = UploadedFile::fake()->create('shell.php', 10);
        $this->postJson('/paper/upload', ['file' => $bad])->assertStatus(422);

        // Upload compiled PDF and stream inline + download
        $pdf = UploadedFile::fake()->createWithContent('main.pdf', "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
        $this->postJson('/paper/upload-pdf', ['file' => $pdf])->assertOk()->assertJson(['has_pdf' => true]);
        $this->get('/paper/pdf')->assertOk();
        $this->get('/paper/pdf?download=1')->assertOk();

        // Export Overleaf-ready ZIP archive
        $zipRes = $this->get('/paper/export-zip')->assertOk();
        $this->assertNotEmpty($zipRes->getFile()->getSize());

        // Delete custom file while protecting main.tex, and verify reset restores template
        $this->deleteJson('/paper/file', ['path' => 'sections/eval.tex'])->assertOk();
        $this->deleteJson('/paper/file', ['path' => 'main.tex'])->assertStatus(422);
        $reset = $this->postJson('/paper/reset')->assertOk()->json('content');
        $this->assertStringContainsString('\begin{thebibliography}', $reset);
    }
}
