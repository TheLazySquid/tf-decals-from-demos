<script lang="ts">
    import { parseFiles, type ParsedDemo } from "$lib/parser";
    import { decalUrls, fetchDecal, purgeFailed } from "$lib/proxy.svelte";
	import { Modal, Toggle } from "flowbite-svelte";

	let dropping = $state(false);
	let files: File[] = $state([]);
	let parsed = $state(0);
	
	let apiInfoOpen = $state(false);
	let steamApiKey = $state("");
	let inspectedDecalUrl: string | null = $state(null);
	
	let useTfview = $state(localStorage.getItem("use-tfview") === "true");
	$effect(() => localStorage.setItem("use-tfview", useTfview.toString()));

	let view = $state(localStorage.getItem("demo-view") || "per-demo");
	$effect(() => localStorage.setItem("demo-view", view));

	function setFiles(list?: FileList | null) {
		if (!list) return;
		files = Array.from(list)
			.filter((f) => f.name.endsWith(".dem"));
	}

	function onDragover(e: DragEvent) {
		e.preventDefault();
	}

	function onDragenter(e: DragEvent) {
		e.preventDefault();
		dropping = true;
	}

	function onDragleave() {
		dropping = false;
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dropping = false;

		setFiles(e.dataTransfer?.files);
	}

	function openPicker() {
		let input = document.createElement("input");
		input.type = "file";
		input.accept = ".dem";
		input.multiple = true;
		input.addEventListener("change", () => {
			setFiles(input.files);
		});
		input.click();
	}

	let parsing = $state(false);
	let output: ParsedDemo[] = $state([]);

	function startParse() {
		if(parsing) return;

		parsing = true;
		parsed = 0;
		output = [];
		
		parseFiles($state.snapshot(files), (demo) => {
			output.push(demo);
			parsed++;

			if(useTfview && demo.ids) {
				for(const id of demo.ids) fetchDecal(id);
			}
		}).then(() => parsing = false);
	}

	function getIds(demos: ParsedDemo[]) {
		const ids = new Set<string>();
		for (const demo of demos) {
			if (!demo.ids) continue;
			for (const id of demo.ids) {
				ids.add(id);
			}
		}

		return ids;
	}

	function onUseTFViewChange() {
		if(!useTfview) return;

		purgeFailed();
		const ids = getIds(output);
		for(const id of ids) fetchDecal(id);
	}
</script>

<Modal size="none" class="w-fit" open={inspectedDecalUrl !== null} onclose={() => inspectedDecalUrl = null}>
	<img src={inspectedDecalUrl} alt="A TF2 decal" class="h-[450px]" />
</Modal>

<Modal bind:open={apiInfoOpen}>
	<div class="text-gray-200 pr-4">
		<p>
			Demos only store the ids of decals, rather than the actual image on the decal.
			In order to convert the ids into useful images the
			<a href="https://partner.steamgames.com/doc/webapi/ISteamRemoteStorage#GetUGCFileDetails"
				class="underline" target="_blank">
				Steam API
			</a>
			needs to be used. Unfortunately, this process cannot be automated in the browser due to CORS restrictions.
		</p>
		<p class="mt-4">
			If you have an instance of
			<a href="https://github.com/TheLazySquid/TFView" class="underline" target="_blank">
				TFView
			</a>
			running with a Steam API key configured, enable the "Fetch images with TFView" option to automatically fetch images through it.
			Otherwise, you can enter your Steam API key and click on the decal ids to view the API response, which contains the image url.
		</p>
		<p class="mt-4">
			You can get a Steam API key by following
			<a href="https://steamcommunity.com/dev/apikey"
				class="underline" target="_blank">
				this link
			</a>
			and signing in with your Steam account. The domain you enter does not matter.
		</p>
	</div>
</Modal>

{#snippet decalDisplay(id: string)}
	{#if useTfview}
		{@const url = decalUrls.get(id)}
		{#if url?.status === "success"}
			<button onclick={() => inspectedDecalUrl = url.url}>
				<img src={url.url} alt="The TF2 decal with ID {id}" />
			</button>
		{:else}
			<div class="border-gray-400 border flex flex-col items-center justify-center text-center text-xs py-2">
				<div>
					{id}
				</div>
				<div>
					{#if !url || url.status === "loading"}
						Loading...
					{:else if url.status === "proxyFailed"}
						TFView failed to fetch decal
					{:else if url.status === "requestFailed"}
						Failed to connect to TFView
					{/if}
				</div>
			</div>
		{/if}
	{:else if steamApiKey}
		<a href="https://api.steampowered.com/ISteamRemoteStorage/GetUGCFileDetails/v1/?key={steamApiKey}&appid=440&ugcid={id}"
			class="underline block" target="_blank">
			{id}
		</a>
	{:else}
		<div>{id}</div>
	{/if}
{/snippet}

{#snippet demoDisplay(demo: ParsedDemo)}
	<div class="border-white border rounded-2xl overflow-hidden">
		<div class="border-b px-2 {demo.ids ? "bg-slate-700" : "bg-red-900"}">
			{ demo.name }
		</div>
		<div class="px-2 py-2 gap-2 place-items-center" class:grid={useTfview} style="grid-template-columns: repeat(auto-fit, minmax(132px, 1fr))">
			{#if !demo.ids}
				Failed to parse demo.
			{:else if demo.ids.length === 0}
				No decals found.
			{:else}
				{#each demo.ids as id}
					{@render decalDisplay(id)}
				{/each}
			{/if}
		</div>
	</div>
{/snippet}

<div class="flex justify-center">
	<div class="flex flex-col px-4 gap-2" style="width: min(100%, 1000px)">
		<h1 class="text-2xl font-bold">Extract Decals from TF2 Demos</h1>
		<button class="bg-slate-700 h-[200px] rounded-2xl text-center
			content-center border-white border-2 {dropping ? "border-solid" : "border-dashed"}"
			ondragover={onDragover} ondragenter={onDragenter} ondragleave={onDragleave}
			ondrop={onDrop} onclick={openPicker}>
			{#if files.length === 0}
				Upload or drag and drop demos.
				<div class="text-xs">
					Nothing will be uploaded, demos are processed locally in your browser.
				</div>
			{:else if files.length === 1}
				{files[0].name}
			{:else}
				{files.length} files selected
			{/if}
		</button>
		<div class="flex items-center gap-2">
			Fetch images with TFView
			<button onclick={() => apiInfoOpen = true}
				class="bg-slate-700 w-6 rounded-lg">
				?
			</button>
			<Toggle class="cursor-pointer" bind:checked={useTfview} onchange={onUseTFViewChange} />
		</div>
		{#if !useTfview}
			<div class="flex gap-2">
				<label for="apikey">
					Steam API Key (optional)
				</label>
				<button onclick={() => apiInfoOpen = true}
					class="bg-slate-700 w-6 rounded-lg">
					?
				</button>
				<input id="apikey" type="password" bind:value={steamApiKey}
					class="flex-grow border-b border-gray-400 outline-none" />
			</div>
		{/if}
		<div class="flex gap-2">
			<button disabled={files.length === 0}
				class="bg-slate-700 rounded-lg px-2 py-1"
				onclick={() => startParse()}>
				{#if useTfview}
					Extract Decals
				{:else}
					Extract Decal Ids
				{/if}
			</button>
			<select bind:value={view}>
				<option value="per-demo">
					{#if useTfview}
						Show decals per demo
					{:else}
						Show decal ids per demo
					{/if}
				</option>
				<option value="ids">
					{#if useTfview}
						Just show decals
					{:else}
						Just show decal ids
					{/if}
				</option>
			</select>
		</div>
		{#if parsing || output.length > 0}
			<div class="bg-slate-800 rounded-lg border-white border p-2 mt-2 flex flex-col gap-2">
				{#if parsing}
					<div class="flex items-center gap-4">
						<div class="text-xl font-bold">Parsing Demos</div>
						<progress max={files.length} value={parsed}></progress>
					</div>
				{/if}
				{#if view === "per-demo"}
					<div class="grid gap-2" style="grid-template-columns: repeat(auto-fit, minmax({useTfview ? 450 : 240}px, 1fr))">
						{#each output as demo}
							{@render demoDisplay(demo)}
						{/each}
					</div>
				{:else}
					{@const ids = getIds(output)}
					<div class="gap-2 place-items-center" class:grid={useTfview} style="grid-template-columns: repeat(auto-fit, minmax(132px, 1fr))">
						{#if ids.size === 0}
							{#if !parsing}
								No decals found.
							{/if}
						{:else}
							{#each ids as id}
								{@render decalDisplay(id)}
							{/each}
						{/if}
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>