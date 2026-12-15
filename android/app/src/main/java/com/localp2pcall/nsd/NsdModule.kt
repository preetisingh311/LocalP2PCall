package com.localp2pcall.nsd

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.net.Inet4Address // <-- NEW
import java.net.NetworkInterface // <-- NEW

class NsdModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {

    companion object {
        const val SERVICE_TYPE = "_localcall._tcp."
    }

    private val nsd: NsdManager = ctx.getSystemService(Context.NSD_SERVICE) as NsdManager
    private var regListener: NsdManager.RegistrationListener? = null
    private var discListener: NsdManager.DiscoveryListener? = null
    private val queue = ArrayDeque<NsdServiceInfo>()
    private var resolving = false

    override fun getName() = "NsdModule"

    private fun emit(event: String, map: com.facebook.react.bridge.WritableMap) {
        if (!ctx.hasActiveReactInstance()) return
        ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(event, map)
    }

    // ---------- NEW: Get Local Wi-Fi / Hotspot IPv4 Address ----------
    @ReactMethod
    fun getLocalIpAddress(promise: Promise) {
        try {
            val interfaces = NetworkInterface.getNetworkInterfaces()
            while (interfaces.hasMoreElements()) {
                val intf = interfaces.nextElement()
                val addrs = intf.inetAddresses
                while (addrs.hasMoreElements()) {
                    val addr = addrs.nextElement()
                    if (!addr.isLoopbackAddress && addr is Inet4Address) {
                        val ip = addr.hostAddress
                        // Wi-Fi या Hotspot का प्राइवेट IP (192.168.x.x या 10.x.x.x) प्राथमिकता से दें
                        if (ip != null && (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172."))) {
                            promise.resolve(ip)
                            return
                        }
                    }
                }
            }
            promise.resolve("0.0.0.0")
        } catch (e: Exception) {
            promise.reject("IP_ERROR", e.message)
        }
    }

    // ---------- HOST: advertise service ----------
    @ReactMethod
    fun register(name: String, port: Int, promise: Promise) {
        unregisterInternal()
        val info = NsdServiceInfo().apply {
            serviceName = name
            serviceType = SERVICE_TYPE
            setPort(port)
        }
        var done = false
        val l = object : NsdManager.RegistrationListener {
            override fun onServiceRegistered(i: NsdServiceInfo) {
                if (!done) { done = true; promise.resolve(i.serviceName) }
            }
            override fun onRegistrationFailed(i: NsdServiceInfo, code: Int) {
                if (!done) { done = true; promise.reject("NSD_REG_FAILED", "Registration failed: $code") }
            }
            override fun onServiceUnregistered(i: NsdServiceInfo) {}
            override fun onUnregistrationFailed(i: NsdServiceInfo, code: Int) {}
        }
        regListener = l
        try {
            nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, l)
        } catch (e: Exception) {
            promise.reject("NSD_REG_ERROR", e)
        }
    }

    @ReactMethod
    fun unregister() = unregisterInternal()

    private fun unregisterInternal() {
        regListener?.let { try { nsd.unregisterService(it) } catch (_: Exception) {} }
        regListener = null
    }

    // ---------- CLIENT: discover services ----------
    @ReactMethod
    fun startDiscovery() {
        stopDiscoveryInternal()
        val l = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(t: String) {}
            override fun onDiscoveryStopped(t: String) {}
            override fun onStartDiscoveryFailed(t: String, code: Int) {}
            override fun onStopDiscoveryFailed(t: String, code: Int) {}

            override fun onServiceFound(info: NsdServiceInfo) {
                synchronized(this@NsdModule) { queue.add(info) }
                resolveNext()
            }

            override fun onServiceLost(info: NsdServiceInfo) {
                val m = Arguments.createMap().apply { putString("name", info.serviceName) }
                emit("nsdServiceLost", m)
            }
        }
        discListener = l
        try {
            nsd.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, l)
        } catch (_: Exception) {}
    }

    // NsdManager resolves one service at a time -> use a queue
    @Synchronized
    private fun resolveNext() {
        if (resolving) return
        val next = queue.removeFirstOrNull() ?: return
        resolving = true
        try {
            nsd.resolveService(next, object : NsdManager.ResolveListener {
                override fun onResolveFailed(i: NsdServiceInfo, code: Int) {
                    finishResolve()
                }
                override fun onServiceResolved(i: NsdServiceInfo) {
                    val m = Arguments.createMap().apply {
                        putString("name", i.serviceName)
                        putString("host", i.host?.hostAddress ?: "")
                        putInt("port", i.port)
                    }
                    emit("nsdServiceFound", m)
                    finishResolve()
                }
            })
        } catch (e: Exception) {
            finishResolve()
        }
    }

    @Synchronized
    private fun finishResolve() {
        resolving = false
        resolveNext()
    }

    @ReactMethod
    fun stopDiscovery() = stopDiscoveryInternal()

    private fun stopDiscoveryInternal() {
        discListener?.let { try { nsd.stopServiceDiscovery(it) } catch (_: Exception) {} }
        discListener = null
        synchronized(this) { queue.clear(); resolving = false }
    }

    // Required by NativeEventEmitter
    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Int) {}

    override fun invalidate() {
        stopDiscoveryInternal()
        unregisterInternal()
        super.invalidate()
    }
}
