// JNI bridge between the Ultron Android plugin and llama.cpp (tag b4568).
// Runs GGUF models fully on the device (CPU, baseline armv8-a build).
#include <jni.h>
#include <atomic>
#include <mutex>
#include <string>
#include <vector>
#include <algorithm>
#include "llama.h"

static llama_model * g_model = nullptr;
static int g_n_ctx = 2048;
static int g_n_threads = 2;
static std::mutex g_mtx;
static std::atomic<bool> g_cancel{false};

static std::string j2s(JNIEnv * env, jstring s) {
    if (!s) return "";
    const char * c = env->GetStringUTFChars(s, nullptr);
    std::string r(c ? c : "");
    if (c) env->ReleaseStringUTFChars(s, c);
    return r;
}

static jstring err(JNIEnv * env, const std::string & msg) {
    return env->NewStringUTF(msg.c_str());
}

static void free_model_locked() {
    if (g_model) {
        llama_model_free(g_model);
        g_model = nullptr;
    }
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_zarif_ultron_LlamaJni_nativeVersion(JNIEnv * env, jobject) {
    return env->NewStringUTF("llama.cpp b4568");
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_zarif_ultron_LlamaJni_nativeLoad(JNIEnv * env, jobject, jstring jpath, jint nCtx, jint nThreads) {
    std::lock_guard<std::mutex> lk(g_mtx);
    std::string path = j2s(env, jpath);
    free_model_locked();
    llama_backend_init();

    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = 0;
    mp.use_mmap = true;
    g_model = llama_model_load_from_file(path.c_str(), mp);
    if (!g_model) {
        return err(env, "Could not load the GGUF file. It may be incomplete, damaged, or not a GGUF model.");
    }
    g_n_ctx = nCtx > 0 ? (int) nCtx : 2048;
    g_n_threads = nThreads > 0 ? (int) nThreads : 2;

    // Try one context now so memory problems are reported at load time, not at first message.
    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = (uint32_t) g_n_ctx;
    cp.n_batch = 512;
    cp.n_ubatch = 512;
    cp.n_threads = g_n_threads;
    cp.n_threads_batch = g_n_threads;
    llama_context * ctx = llama_init_from_model(g_model, cp);
    if (!ctx) {
        free_model_locked();
        return err(env, "Not enough free memory to start this model. Pick a smaller model.");
    }
    llama_free(ctx);
    return nullptr; // nullptr means success
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_zarif_ultron_LlamaJni_nativeGenerate(JNIEnv * env, jobject, jstring jprompt, jint maxTokens, jfloat temperature) {
    std::lock_guard<std::mutex> lk(g_mtx);
    if (!g_model) return err(env, "No local model is loaded. Load a model first.");
    g_cancel = false;

    std::string prompt = j2s(env, jprompt);
    const llama_vocab * vocab = llama_model_get_vocab(g_model);
    int maxTok = maxTokens > 0 ? (int) maxTokens : 256;
    if (maxTok > 2048) maxTok = 2048;

    int n = -llama_tokenize(vocab, prompt.c_str(), (int32_t) prompt.size(), nullptr, 0, true, true);
    if (n <= 0) return err(env, "Could not read the prompt text.");
    std::vector<llama_token> tokens((size_t) n);
    n = llama_tokenize(vocab, prompt.c_str(), (int32_t) prompt.size(), tokens.data(), (int32_t) tokens.size(), true, true);
    if (n < 0) return err(env, "Could not read the prompt text.");

    int budget = g_n_ctx - maxTok - 8;
    if (budget < 64) budget = 64;
    if (n > budget) {
        tokens.erase(tokens.begin(), tokens.begin() + (n - budget));
        n = (int) tokens.size();
    }

    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = (uint32_t) g_n_ctx;
    cp.n_batch = 512;
    cp.n_ubatch = 512;
    cp.n_threads = g_n_threads;
    cp.n_threads_batch = g_n_threads;
    llama_context * ctx = llama_init_from_model(g_model, cp);
    if (!ctx) return err(env, "Not enough free memory to run the model. Close other apps and try again.");

    for (int off = 0; off < n; off += 512) {
        int cnt = std::min(512, n - off);
        if (llama_decode(ctx, llama_batch_get_one(tokens.data() + off, cnt)) != 0) {
            llama_free(ctx);
            return err(env, "The model failed while reading the prompt.");
        }
    }

    llama_sampler_chain_params sp = llama_sampler_chain_default_params();
    llama_sampler * smpl = llama_sampler_chain_init(sp);
    llama_sampler_chain_add(smpl, llama_sampler_init_top_k(40));
    llama_sampler_chain_add(smpl, llama_sampler_init_top_p(0.9f, 1));
    llama_sampler_chain_add(smpl, llama_sampler_init_temp(temperature > 0.01f ? temperature : 0.7f));
    llama_sampler_chain_add(smpl, llama_sampler_init_dist(LLAMA_DEFAULT_SEED));

    std::string out;
    for (int i = 0; i < maxTok; i++) {
        if (g_cancel.load()) break;
        llama_token id = llama_sampler_sample(smpl, ctx, -1);
        if (llama_vocab_is_eog(vocab, id)) break;
        char buf[256];
        int len = llama_token_to_piece(vocab, id, buf, (int) sizeof(buf), 0, true);
        if (len > 0) out.append(buf, (size_t) len);
        if (llama_decode(ctx, llama_batch_get_one(&id, 1)) != 0) break;
        if (out.size() > 16000) break;
    }

    llama_sampler_free(smpl);
    llama_free(ctx);
    return env->NewStringUTF(out.c_str());
}

extern "C" JNIEXPORT void JNICALL
Java_com_zarif_ultron_LlamaJni_nativeCancel(JNIEnv *, jobject) {
    g_cancel = true;
}

extern "C" JNIEXPORT void JNICALL
Java_com_zarif_ultron_LlamaJni_nativeUnload(JNIEnv *, jobject) {
    std::lock_guard<std::mutex> lk(g_mtx);
    free_model_locked();
}
