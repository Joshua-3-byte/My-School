import AcademicYear from "../Models/AcademicYear.js";
import { logActivity } from "../utils/activitiesLog.js";

// CREATE ACADEMIC YEAR
export async function createAcademicYear(req, res) {
  try {
    const { name, fromYear, toYear, isCurrent } = req.body;

    const existingYear = await AcademicYear.findOne({ fromYear, toYear });
    if (existingYear) {
      return res.status(400).json({ 
        message: "Academic Year already exists" 
      });
    }

    if (isCurrent) {
      await AcademicYear.updateMany(
        { _id: { $ne: null } },
        { isCurrent: false }
      );
    }

    const academicYear = await AcademicYear.create({
      name,
      fromYear,
      toYear,
      isCurrent: isCurrent || false,
    });

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Created academic year ${name}`,
      });
    }

    res.status(201).json(academicYear);

  } catch (error) {
    res.status(500).json({ message: "Server Error", error });
  }
}

// ALL ACDEMIC YEARS
export async function getAllAcademicYears(req, res) {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search;

    const query = {};
    if (search) {
      query.name = { $regex: search, $options: "i" };
    }

    const [total, years] = await Promise.all([
      AcademicYear.countDocuments(query),
      AcademicYear.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ]);

    res.json({
      years,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server Error", error });
  }
}

// CURRENT ACADEMIC YEAR
export async function getCurrentAcademicYear(req, res) {
  try {
    const currentYear = await AcademicYear.findOne({ isCurrent: true });
    if (!currentYear) {
      return res.status(404).json({ message: "No current academic year found" });
    }
    res.status(200).json(currentYear);
  } catch (error) {
    res.status(500).json({ message: "Server Error", error });
  }
}

// UPDATE ACADEMIC YEAR
export async function updateAcademicYear(req, res) {
  try {
    const { isCurrent } = req.body;
    if (isCurrent) {
      await AcademicYear.updateMany(
        { _id: { $ne: req.params.id } },
        { isCurrent: false }
      );
    }

    const updatedYear = await AcademicYear.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!updatedYear) {
      return res.status(404).json({ message: "Academic Year not found" });
    }

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Updated academic year ${updatedYear.name}`,
      });
    }

    res.status(200).json(updatedYear);
  } catch (error) {
    res.status(500).json({ message: "Server Error", error });
  }
}

// DELETE ACADEMIC YEAR
export async function deleteAcademicYear(req, res) {
  try {
    const year = await AcademicYear.findById(req.params.id);
    if (!year) {
      return res.status(404).json({ message: "Academic Year not found" });
    }

    if (year.isCurrent) {
      return res
        .status(400)
        .json({ message: "Cannot delete the current academic year" });
    }

    await year.deleteOne();

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Deleted academic year ${year.name}`,
      });
    }

    res.status(200).json({ message: "Academic Year deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server Error", error });
  }
}