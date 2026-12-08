# AI/LLM-driven generation of LEGO models, and MCP servers / CLIs / agent tools for building LEGO (state as of 2026-12-08)

Reading notes for the report writer:

- Research date: 2026-12-08. Every item carries its own date where the source gave one.
- "Research prototype" vs "usable tool" is flagged per item.
- Model names such as "GPT-6 Astra", "GPT-6.1 Sol", "GPT-6 Luna", "Claude Opus 5.5", "Claude Haiku 5.5" are reported exactly as the cited 2026 sources write them. I did not independently verify these product names.
- GitHub star counts and commit counts are as shown on the day of fetching (2026-12-08). Several pages did not show a last-commit date.
- Pages I could not open (so claims about them rest on search snippets only, marked UNVERIFIED): the body of the Tom's Hardware article on LDraw Nova, the Devpost page for "Bricked", the `musharna/prompt2brick` repo (404), the mcpservers.org page for BrickScape (403; the GitHub repo itself was read).

## 1. LegoGPT / BrickGPT (CMU, 2025): representation, brick set, grid, stability check, license, availability, results, limitations, follow-ups

### Takeaway
BrickGPT is a fine-tuned 1B Llama that emits one brick per line as `hxw (x,y,z)` on a 20x20x20 grid with only 8 cuboid brick sizes; validity comes entirely from external checks (per-brick rejection sampling for format/library/bounds/collision, then a Gurobi-solved force analysis and "rollback to the first unstable brick"), not from the model. Its 2026 successors from the same group (BrickWright) abandon fine-tuning and instead give a general coding agent a Python assembly API plus a validator, which is the direction most relevant to a Claude-driven CLI/MCP.

### Cited Findings

Identity and status
- The paper is arXiv 2505.05469. v1 (May 2025) is titled "Generating Physically Stable and Buildable LEGO Designs from Text" and names the method LegoGPT; v3 is titled "Generating Physically Stable and Buildable Brick Structures from Text" and names it BrickGPT. The search summary dates v3 to 13 Nov 2025. — [arXiv v1](https://arxiv.org/html/2505.05469v1); [arXiv v3](https://arxiv.org/html/2505.05469v3)
- It was published at ICCV 2025 (supplemental hosted on the CVF open-access site). — [ICCV 2025 supplemental](https://openaccess.thecvf.com/content/ICCV2025/supplemental/Pun_Generating_Physically_Stable_ICCV_2025_supplemental.pdf)
- Repo `AvaLovelace1/BrickGPT`: 1.7k stars, 113 forks, 195 commits, MIT license (the ImportLDraw and FlashTex submodules may carry their own licenses). Status: research prototype with runnable inference code and a demo. — [GitHub BrickGPT](https://github.com/AvaLovelace1/BrickGPT)
- The model card lists the license as MIT and the base model as Llama-3.2-1B-Instruct, which is gated on Hugging Face (needs an access request and `HF_TOKEN`). — [HF model card](https://huggingface.co/cmu-gil/LegoGPT); [GitHub BrickGPT](https://github.com/AvaLovelace1/BrickGPT)

Representation
- Each line is one brick in the form `{h}x{w} ({x},{y},{z})`. All bricks are 1 unit tall and axis-aligned; the order of h and w encodes orientation. Bricks are listed in raster-scan order from bottom to top. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- The repo writes three outputs per run: `output.txt` (lines of `hxw (x,y,z)`), `output.ldr` (LDraw) and `output.png` (render). — [GitHub BrickGPT](https://github.com/AvaLovelace1/BrickGPT)
- Brick library: 8 standard bricks only: 1x1, 1x2, 1x4, 1x6, 1x8, 2x2, 2x4, 2x6 (14 allowed dimension strings once rotations are counted). No plates, tiles or slopes. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- World grid: 20x20x20. — [arXiv v3](https://arxiv.org/html/2505.05469v3)

Training data and model
- Dataset StableText2Brick: more than 47,000 stable structures of more than 28,000 unique objects in 21 ShapeNetCore categories, five GPT-4o captions per shape, about 240k prompts. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- Fine-tuning is LoRA (rank 32, alpha 16) on Llama-3.2-1B-Instruct, about 3.4M trainable parameters. — [arXiv v3](https://arxiv.org/html/2505.05469v3)

Validity and stability machinery
- Brick-by-brick rejection sampling rejects a brick that is badly formatted, not in the library, outside the world, or colliding with existing bricks (voxel overlap); the brick is resampled. Stability is not checked per brick. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- Stability uses the StableLego analysis: a nonlinear program over candidate forces with non-negativity, mutual-exclusion and Newton's-third-law constraints, solved with Gurobi, giving a per-brick score in [0,1]; the structure is stable if every score is above 0. Average time is about 0.35 s for structures under 200 bricks. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- Physics-aware rollback: after the end token, if the structure is unstable, generation rolls back to just before the first unstable brick and resumes. Up to 100 rollbacks; median 2; 1.2% of designs exceed the limit. Median generation time 40.8 s. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- Gurobi needs a license (free for academics). Without it, `--use_gurobi False` switches to a connectivity-based check that the README calls "simpler but less accurate". — [GitHub BrickGPT](https://github.com/AvaLovelace1/BrickGPT)

Results (paper Table 1; "% valid" / "% stable")
- Full method: 100% valid / 98.8% stable. Without rollback: 100% / 24.0%. Without rejection sampling or rollback: 37.2% / 12.8%. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- Pre-trained Llama zero-shot: 0% valid. In-context learning 5-shot: 2.4% valid, 1.2% stable. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- Mesh-then-legolize baselines: LLaMA-Mesh 94.8% / 50.8%, LGM 100% / 25.2%, XCube 100% / 75.2%, Hunyuan3D-2 100% / 75.2%. — [arXiv v3](https://arxiv.org/html/2505.05469v3)

Colour and robots
- Colour is post-hoc: either UV texturing with FlashTex, or per-brick uniform colour snapped to the closest LDraw colour. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- Structures were assembled by a dual-arm robot system (two Yaskawa GP4) with an assembly-by-disassembly search for order. — [arXiv v3](https://arxiv.org/html/2505.05469v3)

Stated limitations
- Restricted to the 20x20x20 grid and 21 categories; fixed brick library with no slopes or tiles; out-of-distribution prompts may need larger-scale training. — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- A later independent evaluation (BrickWright, Oct 2026) measured BrickGPT at 0.990 valid but with 2.67 connected components on average and a low prompt-adherence VQA score of 0.0658 on its 512-prompt benchmark. — [BrickWright project page](https://avalovelace1.github.io/brickwright)

Follow-ups 2025-2026
- Prompt-to-Product (arXiv 2508.21063, Aug 2025): uses BrickGPT for design and a bimanual robot system (BrickMatic) to physically build the result. Research prototype. — [arXiv 2508.21063](https://arxiv.org/html/2508.21063v1)
- BrickNet (Kulits and Schmid, CVPR 2026, arXiv 2604.22984): a fine-tuned LLM that generates build sequences as a connectivity graph, not absolute poses. Dataset: 320,808 LDraw samples with 9,743 unique parts (pretraining), 67,185 collision-free captioned samples of 4 to 100 parts (fine-tuning). Code at `kulits/BrickNet`; dataset by request form. — [BrickNet project page](https://kulits.github.io/BrickNet/); [CVPR 2026 paper](https://openaccess.thecvf.com/content/CVPR2026/html/Kulits_BrickNet_Graph-Backed_Generative_Brick_Assembly_CVPR_2026_paper.html)
- BrickNet's connector model has five connection types: stud, hinge, axle, ball, fixed. A placement reads like `b brick 1x2 | purple` then `a stud hole b stud b 90` (my reading of the page's truck example; the page does not fully document the syntax). — [BrickNet project page](https://kulits.github.io/BrickNet/)
- "Rollback-Free Stable Brick Structures Generation" (arXiv 2605.06947, 7 May 2026): reinforcement learning with rewards for collision avoidance, global connectivity, structural interlocking and shape conformity, so that no test-time simulator or rollback is needed. Code `miniHuiHui/STABLE`. The abstract gives no numbers. — [arXiv 2605.06947](https://arxiv.org/abs/2605.06947)
- BrickAnything (arXiv 2605.26182, 25 May 2026): point-cloud-conditioned autoregressive brick generation with a tree tokenization based on local attachment relations, validity-constrained decoding and adaptive rollback. Code `xjtunzy/BrickAnything`. — [arXiv 2605.26182](https://arxiv.org/abs/2605.26182)
- BrickBench (arXiv 2610.12452, 8 Oct 2026; Kulits, Xu, Jones, Schmid, Wu): benchmark for agentic text-to-LEGO-set design, plus BrickAgent, a coding-agent environment. Details in section 2. — [arXiv 2610.12452](https://arxiv.org/abs/2610.12452); [brickben.ch](http://www.brickben.ch)
- BrickWright (arXiv 2610.31651, 22 Oct 2026; Pun et al., same first author as BrickGPT): coding agents write Python against a toolkit called BrickLayer. Details in sections 2 and 5. The BrickGPT README now links to it. — [arXiv 2610.31651](https://arxiv.org/abs/2610.31651); [GitHub BrickGPT](https://github.com/AvaLovelace1/BrickGPT)
- DailyBrick (arXiv 2611.22132, 17 Nov 2026): multi-stage agentic system that writes a construction program through a versioned SDK, with an external "Meta-Reviewer" that replays the build and routes failures back to the responsible stage. No code repo listed, only a project page. — [arXiv 2611.22132](https://arxiv.org/abs/2611.22132)
- "Build, Test, Success: Verification in the Loop Turns LLM Agents into Brick Builders" (NeurIPS 2026 listing): see section 4. — [NeurIPS 2026](https://neurips.cc/virtual/2026/166935)
- BrickFlow, "Connectivity-Guided Brick Reconstruction" (arXiv 2611.17321) appeared in search results and reportedly reuses BrickNet's typed connectors; I did not read it. UNVERIFIED beyond title. — [arXiv 2611.17321](https://arxiv.org/pdf/2611.17321)

### Inferences
- BrickGPT's own ablation is the cleanest evidence that the model is not the source of validity: without the external checks the same fine-tuned model is 37.2% valid and 12.8% stable. A Claude-driven tool should assume the same and put correctness in the tool.
- BrickGPT as a component is a poor fit for "design a custom set on request": 8 brick types, 20-stud cube, no colour at generation time, ShapeNet categories only, and a Gurobi dependency for the good stability check. Its format and its reject/rollback loop are reusable; its weights are not what a set-design CLI needs.
- The field moved in 18 months from "fine-tune a small model on a brick text format" (May 2025) to "give a frontier coding agent an assembly API plus a validator" (Oct-Nov 2026: BrickWright, BrickBench/BrickAgent, DailyBrick). That is the same architecture as the CLI/MCP being designed.

### Gaps
- I did not obtain a literal example line from the paper's HTML (the page gives only the template); the repo README confirms the `hxw (x,y,z)` form.
- No quantitative comparison between "Rollback-Free" / BrickAnything and BrickGPT was available from abstracts.
- The exact Gurobi commercial terms were not checked against Gurobi's own site.

## 2. Other research and commercial systems (older assembly research, benchmarks, legolization, commercial apps)

### Takeaway
Pre-2025 work is mostly RL/transformer sequential assembly on tiny brick sets and is of little direct use; the reusable pieces are the legolization-plus-stability pipeline (Luo 2015, StableLego 2024) and the 2026 agent benchmarks, which show frontier agents reach 100% physical validity only when given a construct/inspect/validate environment, and still lose clearly to human designers on design quality.

### Cited Findings

2026 agent benchmarks (most relevant)
- BrickBench has 300 prompts in three settings: Model (at most 400 parts), Set (400 to 4,000 parts, retail-set scale), and Alt-Build (only the 783 pieces of retail set 10698). Metrics: Valid (part requirement met, collision-free, stable), VQA prompt adherence, Align ELO, Design ELO, token cost. — [brickben.ch](http://www.brickben.ch)
- Environment ablation pooled over 300 prompts: GPT-6 Astra is 1.00 valid with BrickAgent and 0.40 valid without (7.19 collisions on average); GPT-5.6 Luna is 1.00 valid with it and under 0.01 without (155.51 collisions on average). VQA and ELO barely move. The "without" condition is only the LDraw part library plus a short format primer. — [brickben.ch](http://www.brickben.ch)
- Eleven frontier agents were evaluated (including Claude Opus 5.5, Claude Opus 5, GPT-6 Astra, GPT-6.1 Sol, BrickWright on Astra); five produced a valid assembly for every prompt. Prompt adherence is "largely saturated"; the headroom is design quality. In a "LEGO Turing test" no agent was judged human more than one time in five. — [brickben.ch](http://www.brickben.ch)
- BrickAgent places parts through BrickNet's connector system; code at `kulits/BrickAgent`, PyPI package `brickagent`, run data on Hugging Face. License not stated on the project page. — [brickben.ch](http://www.brickben.ch)
- BrickWright results on its 512-prompt benchmark (valid = no collisions or floaters): Claude Haiku 5.5 in Claude Code 0.328 baseline to 1.000; GPT-6 Luna in Codex 0.086 to 1.000; GPT-6.1 Sol 0.641 to 1.000; GPT-6 Astra 0.693 to 1.000. Cost per build stays in the same range ($0.04 to $0.05 for Haiku, $1.21 to $1.28 for Astra). — [BrickWright project page](https://avalovelace1.github.io/brickwright)

Spatial reasoning benchmark
- LEGO-Puzzles (Tang et al., arXiv 2503.19990, March 2025): 1,100 VQA samples over 11 tasks; 20 multimodal models evaluated; the best answer about half the cases while humans exceed 90%. Chain-of-thought does not robustly help multi-step spatial reasoning. Models stumble even on identifying height relations between parts. — [arXiv 2503.19990](https://arxiv.org/html/2503.19990v3); [HF dataset README](https://huggingface.co/datasets/KexianTang/LEGO-Puzzles/blob/main/README.md)

Older sequential-assembly research (all research prototypes)
- Brick-by-Brick (Chung et al., arXiv 2110.15481, 2021): deep RL for combinatorial construction with an action-validity prediction network that filters invalid placements. — [arXiv 2110.15481](https://www.arxiv.org/pdf/2110.15481)
- Budget-Aware Sequential Brick Assembly (arXiv 2210.01021, 2022): a sampling strategy picks the next brick position subject to assembly constraints. — [arXiv 2210.01021](https://arxiv.org/html/2210.01021v3)
- Break and Make (Walsman et al., arXiv 2207.13738, ECCV 2022): an agent disassembles a LEGO model to inspect it, then rebuilds it from scratch (LTRON simulator). — [ECCV 2022](https://www.ecva.net/papers/eccv_2022/papers_ECCV/html/7214_ECCV_2022_paper.php)
- Learning to Build by Building Your Own Instructions (Walsman et al., arXiv 2410.01111, ECCV 2024): the agent saves images while disassembling to make its own instruction book (InstructioNet), which serves as explicit step-by-step memory. — [arXiv 2410.01111](https://arxiv.org/abs/2410.01111v1)
- TreeSBA (Guo et al., arXiv 2407.15648, ECCV 2024): a breadth-first "LEGO-Tree" and tree-transformer predict assembly actions from multi-view images. — [arXiv 2407.15648](https://arxiv.org/abs/2407.15648)
- Image2Lego (Lennon et al., MIT, arXiv 2108.08477, Aug 2021): end-to-end image to brick model via a 3D voxel intermediate. — [arXiv 2108.08477](https://arxiv.org/abs/2108.08477v1)
- Physics-Aware Combinatorial Assembly Planning (Liu et al., arXiv 2408.10162, 2024): an online physics-aware action mask filters invalid actions during policy learning. — [arXiv 2408.10162](https://arxiv.org/pdf/2408.10162)
- AssemblyComplete (arXiv 2410.15469, 2024): 3D combinatorial assembly completion with deep RL on LEGO bricks. — [arXiv 2410.15469](https://arxiv.org/html/2410.15469v1)

Legolization and stability
- Legolization (Luo et al., SIGGRAPH Asia 2015): a force-based stability metric replaces earlier heuristic metrics, and a layout refinement algorithm iteratively rebuilds the layout around the weakest region. It starts from 1x1 bricks and merges. Stated limits: intermediate assembly states can be unstable, and some inputs have no stable layout. — [SIGGRAPH history archive](https://history.siggraph.org/?p=210389); [StableLego paper](https://arxiv.org/html/2402.10711v2)
- StableLego (Liu, Deng, Wang, Liu; arXiv 2402.10711, Feb 2024, revised Mar 2025): see section 6. Code and a dataset of more than 50k layouts at `intelligent-control-lab/StableLego`. — [arXiv 2402.10711](https://arxiv.org/html/2402.10711v2)

Commercial and consumer tools
- Brick My World (iOS; Kickstarter-era product): scan an object with the phone (ARKit, photogrammetry), voxelize, then compute bricks and instructions; exports PDF or LDR and a parts list; partnered with BrickOwl. App Store ratings are low (2.4 to 3.3 from very few ratings). This is scan-to-voxel, not LLM authoring. — [App Store](https://apps.apple.com/us/app/brick-my-world/id6739494216); [New Atlas](https://newatlas.com/consumer-tech/lego-builder-kickstarter/)
- Brickit: scans a pile of loose bricks and proposes builds with instructions from what you own. — [Laughing Squid](https://laughingsquid.com/brickit-app-leftover-lego-bricks/)
- BrickForgerAI (around Sept 2026, paid credits): prompt to image to 3D shape to brick build using a 55-part library of bricks, plates, tiles and slopes; delivers `.ldr`, parts list and PDF guide; refunds credits if a design cannot be made to hold together; its help center still recommends checking in BrickLink Studio because physical stability is not guaranteed. — [Product Hunt](https://www.producthunt.com/p/brickforgerai/brickforgerai-2)

### Inferences
- The commercial text/photo-to-brick products all use the mesh-or-voxel-then-legolize route with a small part library (55 parts for BrickForgerAI), which gives sculptural "voxel statue" models, not set-like builds with SNOT, slopes and sub-assemblies. An LLM-authored approach is the only route in this survey that produces set-like designs.
- The BrickBench result (validity saturates with tooling; design quality does not) suggests the tool should spend its effort on making validity cheap and automatic, and leave design iteration (render, compare, revise) as the place where the model's budget goes.
- LEGO-Puzzles (2025) explains why image-only feedback is not sufficient: models were weak at reading relative height and adjacency from pictures, so structured textual validator output should be primary and renders secondary.

### Gaps
- I found no reliable source on LEGO Group's own generative-AI design experiments.
- I did not research Blender "Bricker"/brickify add-ons, "Legolizer", or Brickmosaic; no sourced facts on them are included.
- BrickBench's full per-agent score table was not in the captured page.
- BrickNet's base model and quantitative results were not on the project page.

## 3. Existing MCP servers, CLIs, agent skills and APIs for LEGO

### Takeaway
By late 2026 there are at least six open-source MCP servers that let an LLM author brick models, plus several catalog-lookup servers backed by Rebrickable data, but almost all are tiny personal projects (0 to 3 stars); the more mature building blocks are the research-backed BrickWright skill / BrickLayer SDK (MIT), BrickAgent (PyPI), LDraw Nova (AGPL, 589 stars) and `ldraw-mcp` for rendering. No MCP server wrapping the official BrickLink store/price API was found.

### Cited Findings

Model-authoring MCP servers

| Project | What it exposes | Representation | Validation | Maturity |
|---|---|---|---|---|
| [Axel-Jalonen/lego-mcp](https://github.com/Axel-Jalonen/lego-mcp) | 8 tools: `new_build`, `list_parts`, `place_brick(part,x,y,z,rotation,color)`, `remove_brick`, `get_build`, `view_layers` (top-down ASCII per plate layer), `load_build`, `export_build` (ldraw or Blender script) | x,y in studs; z in plates (brick = 3); named parts like `brick_2x4`, `plate_1x6`, `tile_2x2`, `slope_2x2`, `slope_inv_1x2` | Hard-rejects unknown parts, collisions, unconnected placements, stacking on tiles, and removals that would orphan pieces; cantilever warning is advisory only | Python/FastMCP, MIT, v0.1.0, 3 stars, 2 commits |
| [ElRashoMacuin24/brickbuilder-mcp](https://github.com/ElRashoMacuin24/brickbuilder-mcp) (via [Glama listing](https://glama.ai/mcp/servers/f8bukzjyh0)) | 15 tools incl. `add_parts` (batch), `remove_parts` (ids or region), `undo`, `fill_layers` (layers + legend), `build_mosaic`, `image_to_grid`, `describe_model`, `check_model`, `render_model` (optionally beside a reference photo), `export_ldr` | Stud grid, y in plates; JSON autosave; any LDraw part allowed, non-catalog parts treated as bounding boxes | Collision check on add (skips and reports); `check_model` finds floating groups and loose groups | Python 3.11+, MIT; stars not shown |
| [xanzure/brickscape](https://github.com/Xanzure/BrickScape) | 11 tools: `guide`, `search_parts`, `part_info`, `build` (compile+repair+validate a JSON plan), `render` (4 views), `compare` (render from a reference photo's viewpoint), `study_reference`, `parts_list` (CSV + BrickLink wanted-list XML), `export` (.io), `instructions` (PDF + stepped .ldr), `check` | JSON plan of high-level ops (`hill`, `block`, `path`, `water`, `tree`, `brick`, `ldraw`...) in studs and plates; "the client never computes LDraw coordinates" | Real part and real part/colour pair, proper rotations only, duplicates, mesh-based collisions (overlap over 0.8 LDU), connectivity to baseplate via LDCad connection points; auto-repair; no gravity/clutch check | Python, MIT, 57 commits, 1 star; landscape-focused |
| [kacper673/BrickLink-Studio-MCP](https://github.com/kacper673/BrickLink-Studio-MCP) | 16 tools: `search_parts`, `get_part_info`, `list_colors`, `add_parts`, `update_parts`, `remove_parts`, `create_submodel`, `add_step`, `check_collisions`, `render_model`, `convert_model`, `open_in_studio`... | Raw LDraw units (1 stud = 20 LDU, 1 plate = 8, 1 brick = 24, Y points down); reads/writes `.io`, `.ldr`, `.mpd` | Collision only; no connectivity check documented | Python, MIT, 0 stars, 4 commits; needs local Studio 2.0 (Windows first) |
| [Antonod1988/brick-mcp](https://github.com/Antonod1988/brick-mcp), a fork of datakurre/brick-mcp (via [Glama listing](https://glama.ai/mcp/servers/icvhvyjmlh)) | `add_part(part_number,color,x,y,z,rotation_matrix,submodel)`, `move_part`, `rotate_part`, `get_bom`, `get_steps`, `search_parts`; later `apply_step`, `validate_build`, `render_step`, `export_instructions`, `undo_last_edit` | Raw positions plus rotation matrices; `.io` and LDraw | `validate_build` checks stud connections and vertical insertion access; optional Windows bridge runs Studio's own stability/connectivity checks | Python 3.14+, 235 unit tests (dated 2026-09-06); Glama marks it inactive |
| [musharna/ldraw-mcp](https://github.com/musharna/ldraw-mcp) ([PyPI](https://pypi.org/project/ldraw-mcp/)) | `render_ldraw_file`, `render_ldraw_text` (multi-azimuth PNG), `check_renderer`, `bill_of_materials`, `lookup_color`, `search_parts` | Consumes LDraw only | Not a validator; reports missing part files | Python, MIT, v0.4.0 released 13 Nov 2026; needs Blender 4.x + ImportLDraw |

- lego-mcp's author states the design goal that a model "can only build physically valid Lego", that error messages are written for the model (rule violated plus a legal alternative, e.g. colliding cells and lowest free z), and that results are judged from engine state, not from the model's claims. The agent demo defaults to `claude-haiku-4-5`. — [GitHub lego-mcp](https://github.com/Axel-Jalonen/lego-mcp)
- BrickScape's self-run benchmark (6 briefs): 6/6 builds pass its strict checker versus 0/6 for plain Claude, and builds are reported 8.9x cheaper and 7.9x faster. This is a small author-run benchmark with no independent replication. — [GitHub BrickScape](https://github.com/Xanzure/BrickScape)
- `ldraw-mcp` renders with headless Blender 4.x and Cycles on CPU, fixed 22 degree elevation, default azimuths -60 and 120 stitched side by side; a ~150-part model takes a few seconds. Its README says a vision model looking at real-geometry renders catches crossed rotation matrices, floating plates and sunken windows that a box-proxy render hides. — [PyPI ldraw-mcp](https://pypi.org/project/ldraw-mcp/)

Research-backed agent toolkits (usable, not MCP)
- BrickWright (`AvaLovelace1/brickwright`): MIT, 61 stars, 14 commits; packages `bricklayer` (SDK: build, validate, export LDraw) and `brickwright` (agent framework). Ships a Claude skill (`brickwright-skill.zip`, invoked with `/brickwright`) that needs no API key or GPU and installs its SDK from PyPI on first run. No MCP server. — [GitHub brickwright](https://github.com/AvaLovelace1/brickwright)
- BrickAgent (`kulits/BrickAgent`, PyPI `brickagent`): coding-agent environment to construct, inspect and validate assemblies through BrickNet's connectors. — [brickben.ch](http://www.brickben.ch)
- LDraw Nova (`anteloc/ldraw-nova`, released early Oct 2026): AGPL-3.0, 589 stars, 60 forks, installs pinned at v0.6.0; Docker web app for OpenAI, Anthropic and OpenRouter; includes an `.agents/skills` directory; no MCP server mentioned. Part search is via SQL, regex, full-text and semantic search over the LDraw library; agents are told not to read library `.dat` files directly. — [GitHub ldraw-nova](https://github.com/anteloc/ldraw-nova)

Catalog / collection lookup servers (no model authoring)
- LEGO Oracle (`gregario/lego-oracle`, npm `lego-oracle`, MIT): 10 tools (`search_sets`, `get_set`, `compare_sets`, `search_parts`, `get_part`, `find_part_in_sets`, `search_minifigs`, `get_minifig`, `browse_themes`, `find_mocs`). Rebrickable data embedded at build time (26,339 sets, 61,702 parts, 275 colours, 1,483,652 inventory entries), no runtime network calls, refreshed daily by GitHub Actions. Install: `claude mcp add lego-oracle -- npx -y lego-oracle`. No pricing data. — [README](https://raw.githubusercontent.com/gregario/lego-oracle/main/README.md)
- bricks-mcp (`wendehals/bricks-mcp`, Go, EPL-2.0, untagged, published 11 Nov 2025): Rebrickable API tools for set overview, set parts, and a user's parts, sets, set lists and part lists. — [pkg.go.dev](https://pkg.go.dev/github.com/wendehals/bricks-mcp)
- Hosted Rebrickable servers also exist: Pipeworx (remote HTTP endpoint, needs a free Rebrickable API key) and Vinkius (11 tools, paid). I read only directory listings for these. UNVERIFIED beyond listing text. — [Pipeworx listing](https://claudemarketplaces.com/mcp/io.github.pipeworx-io/rebrickable); [Vinkius listing](https://vinkius.com/apps/rebrickable-lego-mcp/with/cline)
- Brick Directory: OAuth2-based MCP for collection management ("Add set 75192 to my Rebrickable collection"). Listing only. UNVERIFIED beyond listing text. — [mcpservers.org](https://mcpservers.org/servers/brick-directory-docs-mcp-setup-html)
- brickem-mcp-server (`MichiganBricks`): minifigure price lookup and identification by BrickLink ID or name from its own 18,000+ minifig catalog. Search snippet only. UNVERIFIED. — [Glama listing](https://glama.ai/mcp/servers/dpoxjms3e2)
- No MCP server wrapping the official BrickLink catalog/store/price API turned up in the search. — [search result set, e.g. LobeHub listing for the Studio MCP](https://lobehub.com/mcp/kacper673-bricklink-studio-mcp)

Claude skills (third-party listings; none inspected at source)
- `kacper673/BrickLink-Studio-MCP` ships a companion `lego-studio-design` skill recording lessons from building a bust: studs-out core construction, curved cladding, SNOT coordinate rules, a verified part-geometry table, and a `Frame` placement helper so part origins need not be computed by hand. — [GitHub BrickLink-Studio-MCP](https://github.com/kacper673/BrickLink-Studio-MCP)
- Listings exist for a "BrickLink Studio skill" (uncurrent; LDraw parsing, model generation, BOM export), "LEGO Forge" (agensi.io; clones an MIT toolkit, exports .ldr and parts lists), and a "LEGO MOC" skill (ClawHub; inventory from loose-part photos, then an LDraw design, stdlib-only Python). UNVERIFIED: third-party listing text only. — [skills.cat](https://skills.cat/skills/uncurrent/bricklink-studio-skill); [agensi.io](https://www.agensi.io/skills/lego-forge); [ClawHub](https://clawhub.ai/garmanwu/lego-moc)

### Inferences
- The tool surface has converged across independent projects: (1) part/colour search, (2) batch placement with immediate validation, (3) a whole-model check for floating/loose groups, (4) multi-view render, (5) LDraw export, (6) BOM / BrickLink wanted-list XML. A new CLI/MCP that lacks any of these six would be behind the hobby projects.
- The two servers that expose raw LDU positions and rotation matrices (kacper673, brick-mcp) are the ones that needed to add a helper skill or a `Frame` helper to stop the model computing origins by hand, which supports a stud-grid or connector API over raw matrices.
- None of the hobby MCP servers does force-based stability; all stop at collision plus connectivity (BrickScape says so explicitly). This is a real gap a new tool could fill cheaply for the cuboid subset.
- For parts lookup, embedding the Rebrickable CSV dump locally (as LEGO Oracle does) avoids API keys and rate limits and is the simplest pattern to copy.
- BrickWright's `bricklayer` (MIT, on PyPI) is the strongest candidate to reuse or study before writing a validator from scratch; LDraw Nova's AGPL-3.0 license makes code reuse harder.

### Gaps
- Star counts and last-commit dates were not available for brickbuilder-mcp and brick-mcp (Glama pages only).
- Smithery, PulseMCP and the official `modelcontextprotocol/servers` list were not searched individually; coverage comes from Glama, mcpservers.org, PyPI, pkg.go.dev and GitHub.
- No BrickOwl MCP server was found, but I did not run a dedicated query for it.
- I did not find custom GPTs for LEGO worth reporting; not searched specifically.
- `musharna/prompt2brick` (the pipeline `ldraw-mcp` was extracted from) returned 404, so its architecture is unknown.

## 4. Documented experiments of LLMs writing LDraw or brick DSLs directly: what worked, what failed

### Takeaway
Every documented experiment agrees: asking a model to emit LDraw coordinates directly fails (collisions, floaters, flipped rotations), while having it write a program against a brick API inside a validate-and-render loop works, with large builds (2,000 to 3,000+ parts) reported in CAD but, as far as the sources show, not physically built.

### Cited Findings
- Measured raw-LDraw failure rates (BrickWright baselines, Oct 2026): with only general coding-agent tooling, Claude Code (Haiku 5.5) has a floater-free rate of 0.387 and averages 3.59 connected components; Codex with GPT-6 Luna has a floater-free rate of 0.135 and averages 10.11 components; Codex Sol and Astra are collision-free only 0.654 and 0.709 of the time. — [BrickWright project page](https://avalovelace1.github.io/brickwright)
- Ablation: removing the validator drops validity to 0.586 (Haiku), 0.529 (Luna), 0.779 (Sol). Removing the assembly API keeps validity high for Luna (0.996) but collapses prompt adherence (VQA 0.334 vs 0.695) and part count (7.2 vs 27.4 parts), i.e. without an ergonomic API the model stays valid by building almost nothing. — [BrickWright project page](https://avalovelace1.github.io/brickwright)
- The BrickWright abstract states the assembly API roughly halves inference cost compared with writing raw LDraw. — [arXiv 2610.31651](https://arxiv.org/abs/2610.31651)
- "Build, Test, Success" (NeurIPS 2026 listing): on 13 auto-graded tasks, one-shot generation passes 2 (the two most repetitive shapes); the same model in a loop where each placement is written in a "connection language" and checked passes 12 of 13, including a 470-part Taj Mahal. Ablation: the connection language provides physical validity, a single verify-and-repair pass at the end accounts for the rest, and letting the agent invoke checks mid-build adds nothing further. The validator reports which parts are wrong and how. Code promised on acceptance, not yet linked. — [NeurIPS 2026](https://neurips.cc/virtual/2026/166935)
- LDraw Nova author's lessons (repo README): LLMs are poor at geometry math so math is routed through Python; agents do better writing Python that produces geometry than computing positions; agents learn more from example Python generators than from example LDraw files; only "expensive, high-end models" produce large correct models; earlier attempts by the same author (ldbuilder-ai, py2bricks, py4bricks) fell short. — [GitHub ldraw-nova](https://github.com/anteloc/ldraw-nova)
- LDraw Nova Show HN thread (about 3 Oct 2026; 170 points, 51 comments at capture): frequent rotation sign flips (-90 where +90 was needed); simple houses came out well with enough examples; Technic and mechanisms were much harder and cost roughly $5 per mechanism on Astra (author's rough guess); collision and connection check tools "really helps in finishing the job"; LDCad connector data let agents write connection checks; Nova "doesn't handle any physical constraints regarding stability, just collision"; strong constraints produced look-alike buildings while weak ones drifted into unbuildable models; the author has not physically built any model. — [Hacker News thread](https://news.ycombinator.com/item?id=49937916)
- LDraw Nova's headline example is a Claude-built "Sakura Garden" of 2,175 pieces, existing only in CAD. — [remio.ai write-up](https://www.remio.ai/post/ldraw-nova-lego-design-reaches-2-175-pieces-but-physical-buildability-remains-un); [Tom's Hardware (headline only read)](https://www.tomshardware.com/tech-industry/artificial-intelligence/open-source-tool-designs-lego-builds-with-more-than-2-000-real-pieces-their-programs-output-detailed-cad-files-but-no-models-have-been-built-yet)
- Prompt-to-Parts (David Noever, arXiv 2512.15743, 10 Dec 2025): uses LDraw as a "text-rich intermediate representation", a "bag of bricks" constrained vocabulary as a "physical API", and a Python library for programmatic generation; reports models of more than 3,000 parts (search summary mentions a 3,122-part ISS). The abstract gives no quantitative validity metrics. — [arXiv 2512.15743](https://arxiv.org/abs/2512.15743)
- BrickGPT paper: in-context learning with 5 examples on a pre-trained Llama gives 2.4% valid structures, zero-shot 0%. (Small 2025 model; shown as a lower bound.) — [arXiv v3](https://arxiv.org/html/2505.05469v3)
- BrickScape author: running the mesh-based checker on the project's own earlier generators exposed many collisions; a fit-aware placement rewrite cut terraced-hill collisions from 89 to 9 and rock-cliff collisions from 27 to 0. — [GitHub BrickScape](https://github.com/Xanzure/BrickScape)
- A Devpost project "Bricked" reportedly notes that bricks start floating and pieces do not mesh, and addresses this with deterministic checks. UNVERIFIED: search snippet only, page returned 403. — [Devpost](https://devpost.com/software/a-feuvb1)

### Inferences
- The failure list for unassisted LLM authoring is consistent across sources: interpenetrating parts, floating parts, many disconnected components, wrong rotation sign/handedness, and silent "success" claims. Wrong or invented part IDs are handled in every working system by a search tool plus hard rejection of unknown parts, which implies it is a common enough failure to design for, though no source quantifies it.
- Two independent 2026 results (BrickWright ablation, "Build, Test, Success") point the same way on where to put effort: a placement language that makes invalid states hard to express matters more than frequent mid-build checking, and one mandatory final validate-and-repair pass captures most of the remaining benefit.
- The constraint/creativity tradeoff noted by the Nova author is a design warning: high-level primitives that are too templated (e.g. "house" generators) give repetitive output. Primitives should be geometric (wall, fill, layer, mirror, array), not semantic.
- No source documents a physically assembled LLM-authored set-scale model outside robot-lab settings for small BrickGPT structures. Claims of "buildable" for 2,000+ part models are CAD-validity claims.

### Gaps
- No Reddit, Eurobricks or Rebrickable forum threads were found by the queries run; community experience here rests on one HN thread and repo READMEs.
- The Tom's Hardware article body could not be retrieved; the pipeline description (JSON plan, then Python program, then LDraw) comes from the search summary of that article and from the repo.
- Prompt-to-Parts: which LLMs were used and how validity was scored were not on the abstract page.
- No source quantifies the rate of hallucinated LDraw part IDs.

## 5. Recommended intermediate representation and tool design for LLM authoring

### Takeaway
The evidence favours a code-or-plan representation in stud/plate grid units (or typed connectors) with named real parts, compiled by the tool into LDraw, over raw LDraw matrices; validation (real part, collision, connection to ground) must run automatically on every build with model-readable error messages that include a suggested fix, and a multi-view render is a secondary check for appearance.

### Cited Findings

Coordinates and units
- Three independent tools expose studs horizontally and plates vertically (1 brick = 3 plates), with rotation limited to 0/90 (or 0/90/180/270 for slopes): lego-mcp, brickbuilder-mcp, BrickScape. — [lego-mcp](https://github.com/Axel-Jalonen/lego-mcp); [brickbuilder-mcp](https://glama.ai/mcp/servers/f8bukzjyh0); [BrickScape](https://github.com/Xanzure/BrickScape)
- The LDraw target units the compiler must emit: 1 stud = 20 LDU, 1 plate = 8 LDU, 1 brick = 24 LDU, Y axis pointing down. — [BrickLink-Studio-MCP](https://github.com/kacper673/BrickLink-Studio-MCP)
- BrickScape states the rule outright: the client never computes LDraw coordinates; it sends a JSON plan and the server compiles, repairs and validates. — [BrickScape](https://github.com/Xanzure/BrickScape)

Connector-based placement (the research direction)
- BrickNet represents a build as a spanning tree over the connection graph: each step adds a part and one edge naming which connector of the new part mates with which connector of an existing part, plus a rotation. The authors argue this keeps sequences physically grounded compared with absolute poses. — [BrickNet project page](https://kulits.github.io/BrickNet/)
- BrickLayer offers both styles: `b.add(part, position, rotation, relative_to, name)` for exact poses and `b.connect(...)` with `find_connector(...)` to align typed connectors automatically; parts are `Element(ldraw_id, color)`. — [BrickWright project page](https://avalovelace1.github.io/brickwright)
- LDCad's shadow library is the connector-data source used by BrickScape and by LDraw Nova's agents; BrickScape notes parts without detailed data get default connection points and are listed in the report. — [BrickScape](https://github.com/Xanzure/BrickScape); [Hacker News thread](https://news.ycombinator.com/item?id=49937916)

Code vs tool calls
- BrickWright's agent writes one `build.py` containing `create_build()` and `run_tests()` and iterates plan, execute, validate; tools are `validate`, `render` (multi-view or custom view), `finalize`, and `explore` (run a Python snippet to inspect the API). — [BrickWright project page](https://avalovelace1.github.io/brickwright)
- BrickWright's `validate` compiles the file, checks collisions and floaters, checks the expected number of connected components, and runs the agent's own tests. — [BrickWright project page](https://avalovelace1.github.io/brickwright)
- DailyBrick frames the task as writing a program whose every intermediate step is executable, compiled through a versioned SDK from semantic subparts down to bricks, instead of one long description of all connections. — [arXiv 2611.22132](https://arxiv.org/abs/2611.22132)
- brickbuilder-mcp notes that large builds can be generated by scripts working on a colour voxel grid instead of one tool call per part, and offers batch primitives (`add_parts`, `fill_layers` with a legend, `build_mosaic`). — [brickbuilder-mcp](https://glama.ai/mcp/servers/f8bukzjyh0)
- LDraw Nova keeps an editable JSON plan per model plus an optional Python generator, and exports multi-module MPD files. — [GitHub ldraw-nova](https://github.com/anteloc/ldraw-nova)

Validation and feedback
- lego-mcp's error design: rejection messages name the violated rule and offer a legal alternative (colliding cells and lowest free z; a suggested valid z for an unconnected piece; name suggestions for unknown parts). The author reports the model recovered from each rejection while building a corbelled arch. — [lego-mcp](https://github.com/Axel-Jalonen/lego-mcp)
- BrickScape validates that each part exists in the LDraw library and in the chosen supplier catalog and that each part/colour pair really exists, and auto-swaps an invalid colour for the nearest valid one. — [BrickScape](https://github.com/Xanzure/BrickScape)
- brickbuilder-mcp treats parts outside its curated catalog as bounding boxes for collision and connectivity, while exporting the real part. — [brickbuilder-mcp](https://glama.ai/mcp/servers/f8bukzjyh0)
- Text inspection views exist alongside renders: lego-mcp's `view_layers` returns a top-down ASCII map per plate layer; brickbuilder-mcp's `describe_model` reports by level. — [lego-mcp](https://github.com/Axel-Jalonen/lego-mcp); [brickbuilder-mcp](https://glama.ai/mcp/servers/f8bukzjyh0)
- Render feedback: BrickScape renders four fixed views in one image and has a `compare` tool that renders from a reference photo's viewpoint beside the photo; brickbuilder-mcp's `render_model` accepts a reference image; `ldraw-mcp` argues for real-geometry renders over box proxies. — [BrickScape](https://github.com/Xanzure/BrickScape); [brickbuilder-mcp](https://glama.ai/mcp/servers/f8bukzjyh0); [PyPI ldraw-mcp](https://pypi.org/project/ldraw-mcp/)
- Multimodal models answered only about half of LEGO-Puzzles spatial questions correctly in 2025, versus over 90% for humans. — [arXiv 2503.19990](https://arxiv.org/html/2503.19990v3)

Downstream outputs
- Existing tools emit stepped `.ldr` (one build step per level in brickbuilder-mcp; `STEP`s plus a PDF in BrickScape), BOM rows of part x colour x quantity (`ldraw-mcp`), and `parts.csv` plus BrickLink wanted-list XML (BrickScape). — [brickbuilder-mcp](https://glama.ai/mcp/servers/f8bukzjyh0); [BrickScape](https://github.com/Xanzure/BrickScape); [PyPI ldraw-mcp](https://pypi.org/project/ldraw-mcp/)

### Inferences (design recommendations for the CLI/MCP)
- For a coding agent such as Claude Code, a CLI plus a small Python (or JSON-plan) build library fits better than a one-brick-per-call MCP: the agent writes a build script, runs `validate`, reads structured errors, runs `render`, edits, repeats. This matches BrickWright, BrickAgent, DailyBrick and Nova. A per-brick MCP (lego-mcp style) suits chat clients without a shell and small models.
- Suggested layering, combining what the surveyed tools do:
  1. Grid layer: `place(part, x, y, z_plates, rot, color)` in studs/plates for the System-brick majority, with the tool owning the stud-to-LDU conversion and part origin offsets.
  2. Geometric macros: wall/row with automatic running bond, filled rectangle/layer, mirror, array, hollow box. Keep them geometric, not semantic.
  3. Connector layer for anything off-grid (SNOT, hinges, slopes on brackets): "attach connector A of new part to connector B of existing part" using LDCad shadow data.
  4. Escape hatch: raw LDraw line, bounding-box validated and flagged "unverified" in the report (the brickbuilder-mcp and brick-mcp pattern).
- Mandatory automatic checks, in order of cost: part ID exists in LDraw; part/colour combination exists in a supplier catalog (Rebrickable dump); bounds; collision; every part reaches the ground through connections; single connected component (or the declared number); then stability warnings. The build should not be exportable as "final" while hard checks fail (BrickWright's `finalize`, lego-mcp's hard rejects).
- Error messages should be written for the model and carry the fix: which part, which cells collide, nearest legal position. Return engine state, never trust the model's summary.
- Give both text and image inspection: per-layer ASCII maps and component lists first (cheap, exact), multi-view renders second (appearance, proportions, colour), with a reference-image side-by-side when the request includes a picture.
- Named parts and sub-assemblies (`name=` in BrickLayer, submodels/MPD in Nova and the Studio MCPs) let the agent refer to things symbolically and map directly to instruction steps and bags.
- Rotation should be an enum (0/90/180/270 about vertical, plus named SNOT orientations), never a free matrix, because rotation sign flips are the most-cited concrete error.
- Let the agent declare tests alongside the build (expected component count, dimensions, part budget, colour palette), as in BrickWright's `run_tests()`.

### Gaps
- BrickLayer's coordinate convention, its handling of SNOT, and how `floating_placements()` is computed are not documented on the pages read; the source code would need to be inspected.
- No source compares "grid coordinates" against "connector graph" head-to-head for a frontier LLM on the same tasks; the recommendation to offer both is an inference.
- No source evaluates ASCII layer views versus image renders as feedback.
- Instruction-step generation quality (sub-assembly ordering, insertion access) is only touched by brick-mcp's "vertical insertion access" check and DailyBrick's abstract.

## 6. Stability and buildability analysis methods usable in a simple tool

### Takeaway
A practical tool can get most of the value from three cheap layers (voxel/mesh collision, a stud-overlap connectivity graph with reachability to the ground, and overhang/cantilever warnings) and treat force-equilibrium analysis in the StableLego style as an optional fourth layer for cuboid bricks, since the published implementation depends on Gurobi and handles only cuboid bricks.

### Cited Findings

Force-based analysis
- StableLego formulation: for each brick, gravity plus candidate forces at each contact point (pressing/pulling at top knobs, supporting/dragging at bottom cavities, horizontal press from neighbours, knob pressing in four horizontal directions). Force and torque balance per brick go into the objective, not the constraints, so structures with floating bricks can still be analysed. Constraints: non-negativity, non-coexistence of pull/press and drag/support at a contact, action-reaction equality, and friction capacity T = 0.98 N. — [arXiv 2402.10711](https://arxiv.org/html/2402.10711v2)
- Decision rule: a per-brick score derived from its friction relative to T; the structure is stable if all bricks are within capacity. Solver: Gurobi via Python. — [arXiv 2402.10711](https://arxiv.org/html/2402.10711v2)
- Runtime: about 0.1 s for hand-crafted examples; under 1 s for fewer than 300 bricks; several seconds expected beyond. BrickGPT reports about 0.35 s on structures under 200 bricks. — [arXiv 2402.10711](https://arxiv.org/html/2402.10711v2); [arXiv 2505.05469v3](https://arxiv.org/html/2505.05469v3)
- Accuracy on 225 physically built objects: proposed method 100% solvable and 99.56% correct (1 wrong); Luo et al. baseline 57.92% solvable and 90.63% correct (12 wrong). — [arXiv 2402.10711](https://arxiv.org/html/2402.10711v2)
- Limits: cuboid bricks only; static analysis; rigid bricks; all connections assumed fully pressed. Dataset: more than 50k layouts from 55 ShapeNetCore categories on a 20x20x20 grid, from under 5 to over 1,100 bricks. — [arXiv 2402.10711](https://arxiv.org/html/2402.10711v2)
- Legolization (Luo et al. 2015) introduced the force-based metric with a threshold and uses it to drive layout refinement around the weakest region; it notes some inputs have no stable layout and intermediate states may be unstable. — [SIGGRAPH history archive](https://history.siggraph.org/?p=210389)

Connectivity-based checks in real tools
- BrickGPT's no-Gurobi fallback is a connectivity-based check, described by its authors as simpler but less accurate. — [GitHub BrickGPT](https://github.com/AvaLovelace1/BrickGPT)
- BrickWright's validator API: `colliding_placements()`, `floating_placements()`, `connected_components()`; feasibility is defined as real parts only, no colliding or floating parts, one connected structure where possible. No force-based stability check is described. — [BrickWright project page](https://avalovelace1.github.io/brickwright)
- brickbuilder-mcp's `check_model` distinguishes floating groups (not connected to anything grounded) from loose groups (resting on the ground but not attached to the main body). — [brickbuilder-mcp](https://glama.ai/mcp/servers/f8bukzjyh0)
- lego-mcp encodes part-specific stud rules: nothing stacks on a tile; slopes have studs only on non-sloped rows; inverted slopes grip below only on their tall rows; baseplates have studs on top only; a piece may also connect upward by pressing its studs under an overhang; removal is refused if it would orphan other pieces. Extreme cantilevers produce a warning, not a rejection. — [lego-mcp](https://github.com/Axel-Jalonen/lego-mcp)
- BrickScape's collision test ray-casts part meshes into solid box columns and flags overlaps above 0.8 LDU (with a 4 LDU allowance for foliage resting on foliage); connectivity requires every part to reach the baseplate through LDCad connection points; it explicitly does not test balance under gravity or clutch strength. — [BrickScape](https://github.com/Xanzure/BrickScape)
- brick-mcp's `validate_build` checks stud connections and vertical insertion access (can the part actually be pushed in at that step), and can delegate stability/connectivity to BrickLink Studio's own engine through a Windows bridge; complex connectors without physics data are marked unverified. — [brick-mcp listing](https://glama.ai/mcp/servers/icvhvyjmlh)
- BrickBench's "Valid" metric requires part-requirement compliance, zero collisions and stability, so a stability check is part of the 2026 benchmark definition of a valid set. — [brickben.ch](http://www.brickben.ch)

Learned or training-time alternatives (not for a simple tool)
- Rollback-Free (May 2026) rewards "structural interlocking" alongside collision avoidance and global connectivity during RL training. — [arXiv 2605.06947](https://arxiv.org/abs/2605.06947)
- Physics-aware action masks filter invalid placements online during assembly planning. — [arXiv 2408.10162](https://arxiv.org/pdf/2408.10162)

### Inferences (a staged validator a small tool can implement)
- Level 0, catalog: part ID exists in the LDraw library; part/colour pair exists in a Rebrickable/BrickLink catalog snapshot; rotation is a proper rotation.
- Level 1, collision: occupancy grid at stud x stud x plate resolution for cuboid parts (BrickGPT, lego-mcp); bounding-box or column-rasterised mesh for other parts with a small tolerance (BrickScape's 0.8 LDU).
- Level 2, connectivity: build a graph whose nodes are parts and whose edges are stud-to-antistud overlaps between vertically adjacent parts (count shared studs as edge weight), honouring per-part stud masks (tiles, slopes, inverted slopes). Flood-fill from the baseplate/ground: unreachable parts are "floating"; components that touch z=0 but do not join the main component are "loose". Report component count.
- Level 3, heuristics as warnings: one-stud connections carrying large sub-assemblies; unbroken vertical seams (no staggered bond) across N layers; centre of mass of the sub-structure above a joint falling outside the support footprint (cantilever/overhang); articulation points of the connectivity graph whose removal detaches many parts. These are my synthesis: the sources show cantilever warnings (lego-mcp) and "interlocking" as a reward term (Rollback-Free), but no source validates specific thresholds.
- Level 4, optional force analysis: a StableLego-style equilibrium program for the cuboid subset. The published code uses Gurobi; whether an open-source solver gives acceptable results is untested in the sources. Given 99.56% accuracy on built models, it is the reference to compare a heuristic against.
- Level 5, buildability order: check each step can be inserted vertically and is supported at the time it is added (brick-mcp's insertion-access check; Legolization's caveat that intermediate states can be unstable).
- Stability should be reported per part (as StableLego and BrickGPT do) so the agent knows where to repair, mirroring BrickGPT's "roll back to the first unstable brick".

### Gaps
- No source benchmarks simple heuristics (staggered bond, shared-stud counts, centre-of-mass tests) against physical ground truth; StableLego compares only against Luo et al.'s force method.
- No source describes force-based stability for non-cuboid parts (slopes, SNOT brackets, Technic pins, hinges); BrickLink Studio's built-in stability check is used as a black box by brick-mcp and its method was not researched.
- Whether StableLego's formulation runs acceptably on an open-source solver (e.g. HiGHS, SCIP, Ipopt) instead of Gurobi is not stated in any source read.
- The exact algorithm of BrickGPT's connectivity fallback was not read from the code.
