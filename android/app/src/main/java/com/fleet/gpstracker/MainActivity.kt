package com.fleet.gpstracker

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.textfield.TextInputEditText

class MainActivity : AppCompatActivity() {

    private lateinit var prefs: SharedPreferences

    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        val allGranted = permissions.values.all { it }
        if (allGranted) {
            startTrackingService()
        } else {
            Toast.makeText(this, getString(R.string.msg_permission_needed), Toast.LENGTH_LONG).show()
            findViewById<MaterialSwitch>(R.id.switchTracking).isChecked = false
        }
    }

    @SuppressLint("SetTextI18n")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        prefs = getSharedPreferences("gps_tracker", MODE_PRIVATE)

        val etServerUrl = findViewById<TextInputEditText>(R.id.etServerUrl)
        val etApiKey = findViewById<TextInputEditText>(R.id.etApiKey)
        val etMatricula = findViewById<TextInputEditText>(R.id.etMatricula)
        val etInterval = findViewById<TextInputEditText>(R.id.etInterval)
        val switchTracking = findViewById<MaterialSwitch>(R.id.switchTracking)
        val tvStatus = findViewById<TextView>(R.id.tvStatus)
        val btnSave = findViewById<Button>(R.id.btnSave)

        etServerUrl.setText(prefs.getString("server_url", getString(R.string.default_server_url)))
        etApiKey.setText(prefs.getString("api_key", getString(R.string.default_api_key)))
        etMatricula.setText(prefs.getString("matricula", ""))
        etInterval.setText(prefs.getInt("interval_sec", 10).toString())

        btnSave.setOnClickListener {
            val serverUrl = etServerUrl.text.toString().trim().trimEnd('/')
            val apiKey = etApiKey.text.toString().trim()
            val matricula = etMatricula.text.toString().trim()
            val interval = etInterval.text.toString().trim().toIntOrNull() ?: 10

            if (serverUrl.isEmpty()) {
                Toast.makeText(this, getString(R.string.msg_enter_server), Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            if (apiKey.isEmpty()) {
                Toast.makeText(this, getString(R.string.msg_enter_api_key), Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            if (matricula.isEmpty()) {
                Toast.makeText(this, getString(R.string.msg_enter_matricula), Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            prefs.edit()
                .putString("server_url", serverUrl)
                .putString("api_key", apiKey)
                .putString("matricula", matricula)
                .putInt("interval_sec", interval)
                .apply()

            Toast.makeText(this, getString(R.string.msg_saved), Toast.LENGTH_SHORT).show()
        }

        switchTracking.setOnCheckedChangeListener { _, isChecked ->
            if (isChecked) {
                val matricula = etMatricula.text.toString().trim()
                val serverUrl = etServerUrl.text.toString().trim().trimEnd('/')
                if (matricula.isEmpty()) {
                    Toast.makeText(this, getString(R.string.msg_enter_matricula), Toast.LENGTH_SHORT).show()
                    switchTracking.isChecked = false
                    return@setOnCheckedChangeListener
                }
                if (serverUrl.isEmpty()) {
                    Toast.makeText(this, getString(R.string.msg_enter_server), Toast.LENGTH_SHORT).show()
                    switchTracking.isChecked = false
                    return@setOnCheckedChangeListener
                }
                prefs.edit()
                    .putString("server_url", serverUrl)
                    .putString("api_key", etApiKey.text.toString().trim())
                    .putString("matricula", matricula)
                    .putInt("interval_sec", etInterval.text.toString().trim().toIntOrNull() ?: 10)
                    .apply()
                checkPermissionsAndStart()
                tvStatus.text = getString(R.string.status_active, matricula)
            } else {
                stopService(Intent(this, GpsTrackingService::class.java))
                tvStatus.text = getString(R.string.status_stopped)
            }
        }
    }

    private fun checkPermissionsAndStart() {
        val permissions = mutableListOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissions.add(Manifest.permission.POST_NOTIFICATIONS)
        }

        val needed = permissions.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }

        if (needed.isEmpty()) {
            startTrackingService()
        } else {
            locationPermissionLauncher.launch(needed.toTypedArray())
        }
    }

    private fun startTrackingService() {
        val intent = Intent(this, GpsTrackingService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent)
        } else {
            startService(intent)
        }
    }
}
