package dev.repline.health

import android.app.Activity
import android.content.Intent
import android.net.Uri
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Mass
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.time.OffsetDateTime

class SessionArgs : Record {
  @Field val clientRecordId: String = ""
  @Field val title: String = ""
  @Field val startTime: String = ""
  @Field val endTime: String = ""
  @Field val exerciseType: String = "strength_training"
  @Field val notes: String? = null
}

class NutritionArgs : Record {
  @Field val clientRecordId: String = ""
  @Field val name: String = ""
  @Field val startTime: String = ""
  @Field val endTime: String = ""
  @Field val mealType: String = "snack"
  @Field val energyKcal: Double = 0.0
  @Field val proteinG: Double = 0.0
  @Field val carbsG: Double = 0.0
  @Field val fatG: Double = 0.0
}

/**
 * Writes Repline workouts and meals to Health Connect. Every record carries
 * clientRecordId = the Repline row id and clientRecordVersion = write time, so
 * writing again updates the same record instead of duplicating it.
 */
class ReplineHealthModule : Module() {
  private val permissions = setOf(
    HealthPermission.getWritePermission(ExerciseSessionRecord::class),
    HealthPermission.getWritePermission(NutritionRecord::class),
  )
  private val requestCode = 0x4C3
  private var pendingPermission: Promise? = null

  private val context get() = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "No Android context", null)
  private fun client() = HealthConnectClient.getOrCreate(context)

  override fun definition() = ModuleDefinition {
    Name("ReplineHealth")

    AsyncFunction("getStatus") {
      when (HealthConnectClient.getSdkStatus(context)) {
        HealthConnectClient.SDK_AVAILABLE -> "available"
        HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
        else -> if (android.os.Build.VERSION.SDK_INT >= 34) "unsupported" else "not_installed"
      }
    }

    AsyncFunction("hasWritePermissions") Coroutine { ->
      client().permissionController.getGrantedPermissions().containsAll(permissions)
    }

    AsyncFunction("requestWritePermissions") { promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      pendingPermission?.resolve(false)
      pendingPermission = promise
      val intent = PermissionController.createRequestPermissionResultContract().createIntent(activity, permissions)
      activity.startActivityForResult(intent, requestCode)
    }

    OnActivityResult { _: Activity, payload ->
      if (payload.requestCode != requestCode) return@OnActivityResult
      val granted = PermissionController.createRequestPermissionResultContract().parseResult(payload.resultCode, payload.data)
      pendingPermission?.resolve(granted.containsAll(permissions))
      pendingPermission = null
    }

    AsyncFunction("upsertExerciseSession") Coroutine { s: SessionArgs ->
      val start = OffsetDateTime.parse(s.startTime)
      val end = OffsetDateTime.parse(s.endTime)
      val record = ExerciseSessionRecord(
        startTime = start.toInstant(),
        startZoneOffset = start.offset,
        endTime = end.toInstant(),
        endZoneOffset = end.offset,
        metadata = Metadata.manualEntry(clientRecordId = s.clientRecordId, clientRecordVersion = System.currentTimeMillis()),
        exerciseType = if (s.exerciseType == "other") ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT else ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING,
        title = s.title.take(100),
        notes = s.notes?.take(1000),
      )
      client().insertRecords(listOf(record))
      Unit
    }

    AsyncFunction("upsertNutrition") Coroutine { n: NutritionArgs ->
      val start = OffsetDateTime.parse(n.startTime)
      val end = OffsetDateTime.parse(n.endTime)
      val record = NutritionRecord(
        startTime = start.toInstant(),
        startZoneOffset = start.offset,
        endTime = end.toInstant(),
        endZoneOffset = end.offset,
        metadata = Metadata.manualEntry(clientRecordId = n.clientRecordId, clientRecordVersion = System.currentTimeMillis()),
        energy = Energy.kilocalories(n.energyKcal),
        protein = Mass.grams(n.proteinG),
        totalCarbohydrate = Mass.grams(n.carbsG),
        totalFat = Mass.grams(n.fatG),
        name = n.name.take(100),
        mealType = when (n.mealType) {
          "breakfast" -> MealType.MEAL_TYPE_BREAKFAST
          "lunch" -> MealType.MEAL_TYPE_LUNCH
          "dinner" -> MealType.MEAL_TYPE_DINNER
          else -> MealType.MEAL_TYPE_SNACK
        },
      )
      client().insertRecords(listOf(record))
      Unit
    }

    AsyncFunction("deleteByClientIds") Coroutine { kind: String, ids: List<String> ->
      val type = if (kind == "nutrition") NutritionRecord::class else ExerciseSessionRecord::class
      client().deleteRecords(type, emptyList(), ids)
      Unit
    }

    Function("openPlayStore") {
      val uri = Uri.parse("market://details?id=com.google.android.apps.healthdata&url=healthconnect%3A%2F%2Fonboarding")
      val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }
  }
}
